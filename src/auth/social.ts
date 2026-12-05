import * as AuthSession from 'expo-auth-session';
import * as WebBrowser from 'expo-web-browser';
import { Platform } from 'react-native';
import type { AuthProvider, User } from '../domain/types';

WebBrowser.maybeCompleteAuthSession();

export type ProviderId = Exclude<AuthProvider, 'mock'>;

export const PROVIDERS: { id: ProviderId; label: string }[] = [
  { id: 'kakao', label: '카카오로 시작하기' },
  { id: 'naver', label: '네이버로 시작하기' },
  { id: 'apple', label: 'Apple로 시작하기' },
  { id: 'google', label: 'Google로 시작하기' },
];

type Discovery = {
  authorizationEndpoint: string;
  tokenEndpoint: string;
};

const DISCOVERY: Record<ProviderId, Discovery> = {
  kakao: {
    authorizationEndpoint: 'https://kauth.kakao.com/oauth/authorize',
    tokenEndpoint: 'https://kauth.kakao.com/oauth/token',
  },
  naver: {
    authorizationEndpoint: 'https://nid.naver.com/oauth2.0/authorize',
    tokenEndpoint: 'https://nid.naver.com/oauth2.0/token',
  },
  google: {
    authorizationEndpoint: 'https://accounts.google.com/o/oauth2/v2/auth',
    tokenEndpoint: 'https://oauth2.googleapis.com/token',
  },
  apple: {
    authorizationEndpoint: 'https://appleid.apple.com/auth/authorize',
    tokenEndpoint: 'https://appleid.apple.com/auth/token',
  },
};

function env(name: string): string {
  return process.env[name]?.trim() ?? '';
}

export function clientIdFor(provider: ProviderId): string {
  if (provider === 'kakao') return env('EXPO_PUBLIC_KAKAO_REST_API_KEY');
  if (provider === 'naver') return env('EXPO_PUBLIC_NAVER_CLIENT_ID');
  if (provider === 'apple') return env('EXPO_PUBLIC_APPLE_SERVICE_ID');
  if (Platform.OS === 'ios') return env('EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID') || env('EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID');
  if (Platform.OS === 'android') {
    return env('EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID') || env('EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID');
  }
  return env('EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID');
}

export function providerReady(provider: ProviderId): boolean {
  if (provider === 'google') {
    return Boolean(
      env('EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID') ||
        env('EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID') ||
        env('EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID'),
    );
  }
  return clientIdFor(provider).length > 0;
}

export function redirectUri(): string {
  return AuthSession.makeRedirectUri({ scheme: 'inplace', path: 'auth' });
}

function scopes(provider: ProviderId): string[] {
  if (provider === 'kakao') return ['profile_nickname', 'account_email'];
  if (provider === 'google') return ['openid', 'profile', 'email'];
  return [];
}

function extraParams(provider: ProviderId): Record<string, string> {
  if (provider === 'apple') return { response_mode: 'query' };
  return {};
}

type Profile = { id: string; name: string; email: string | null };

async function profileFromToken(provider: ProviderId, accessToken: string, idToken?: string): Promise<Profile> {
  try {
    if (provider === 'google') {
      const response = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      const body = (await response.json()) as { sub?: string; name?: string; email?: string };
      if (body.sub) return { id: body.sub, name: body.name || 'Google 사용자', email: body.email ?? null };
    }
    if (provider === 'kakao') {
      const response = await fetch('https://kapi.kakao.com/v2/user/me', {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      const body = (await response.json()) as {
        id?: number;
        kakao_account?: { email?: string; profile?: { nickname?: string } };
      };
      if (body.id) {
        return {
          id: String(body.id),
          name: body.kakao_account?.profile?.nickname || '카카오 사용자',
          email: body.kakao_account?.email ?? null,
        };
      }
    }
    if (provider === 'naver') {
      const response = await fetch('https://openapi.naver.com/v1/nid/me', {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      const body = (await response.json()) as {
        response?: { id?: string; name?: string; email?: string };
      };
      if (body.response?.id) {
        return {
          id: body.response.id,
          name: body.response.name || '네이버 사용자',
          email: body.response.email ?? null,
        };
      }
    }
  } catch {
    // Fall through to a local profile so a successful token still opens the app.
  }

  if (idToken) {
    const payload = decodeJwt(idToken);
    const sub = typeof payload.sub === 'string' ? payload.sub : '';
    if (sub) {
      const email = typeof payload.email === 'string' ? payload.email : null;
      return { id: sub, name: email || 'Apple 사용자', email };
    }
  }

  return { id: accessToken.slice(0, 24), name: provider, email: null };
}

function decodeJwt(token: string): Record<string, unknown> {
  const part = token.split('.')[1];
  if (!part) return {};
  try {
    const padded = part.replace(/-/g, '+').replace(/_/g, '/');
    const json = globalThis.atob(padded);
    return JSON.parse(json) as Record<string, unknown>;
  } catch {
    return {};
  }
}

function userFromProfile(provider: ProviderId, profile: Profile): User {
  return {
    id: `${provider}:${profile.id}`,
    provider,
    providerUserId: profile.id,
    displayName: profile.name,
    email: profile.email,
    createdAt: new Date().toISOString(),
  };
}

export function mockUser(name: string): User {
  const displayName = name.trim() || '나';
  const slug = displayName.toLowerCase().replace(/\s+/g, '-').slice(0, 32) || 'me';
  return {
    id: `mock:${slug}`,
    provider: 'mock',
    providerUserId: slug,
    displayName,
    email: null,
    createdAt: new Date().toISOString(),
  };
}

export async function signInWithProvider(provider: ProviderId): Promise<{ user: User } | { error: string }> {
  const clientId = clientIdFor(provider);
  if (!clientId) {
    return { error: '키가 설정되지 않았습니다. 개발용 로그인으로 들어갈 수 있습니다.' };
  }
  const redirect = redirectUri();
  const request = new AuthSession.AuthRequest({
    clientId,
    redirectUri: redirect,
    responseType: AuthSession.ResponseType.Code,
    scopes: scopes(provider),
    extraParams: extraParams(provider),
    usePKCE: true,
  });

  try {
    const result = await request.promptAsync(DISCOVERY[provider]);
    if (result.type === 'cancel' || result.type === 'dismiss') {
      return { error: '로그인을 취소했습니다.' };
    }
    if (result.type !== 'success') {
      return { error: '로그인 창을 열지 못했습니다.' };
    }

    let accessToken = result.authentication?.accessToken;
    let idToken = result.params.id_token;
    if (!accessToken && result.params.code) {
      const secret = provider === 'naver' ? env('EXPO_PUBLIC_NAVER_CLIENT_SECRET') : '';
      const token = await AuthSession.exchangeCodeAsync(
        {
          clientId,
          code: result.params.code,
          redirectUri: redirect,
          extraParams: {
            code_verifier: request.codeVerifier ?? '',
            ...(secret ? { client_secret: secret } : {}),
          },
        },
        DISCOVERY[provider],
      );
      accessToken = token.accessToken;
      idToken = token.idToken ?? idToken;
    }
    if (!accessToken && !idToken) {
      return { error: '토큰을 받지 못했습니다. 리다이렉트 URI와 키 종류를 확인해 주세요.' };
    }
    const profile = await profileFromToken(provider, accessToken ?? '', idToken);
    return { user: userFromProfile(provider, profile) };
  } catch (error) {
    const message = error instanceof Error ? error.message : '알 수 없는 오류';
    return { error: `로그인에 실패했습니다. ${message}` };
  }
}
