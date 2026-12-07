import { useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { mockUser, PROVIDERS, providerReady, redirectUri, signInWithProvider, type ProviderId } from '../auth/social';
import type { ThemeTokens } from '../domain/themes';
import { useAppState } from '../state/AppState';
import { useTheme } from './useTheme';
import { BlurReveal, Typewriter } from './textMotion';

export function LoginScreen() {
  const insets = useSafeAreaInsets();
  const { login } = useAppState();
  const theme = useTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const [name, setName] = useState('나');
  const [busy, setBusy] = useState<ProviderId | 'mock' | null>(null);

  const startProvider = async (provider: ProviderId, label: string) => {
    if (!providerReady(provider)) {
      Alert.alert(
        '키가 필요합니다',
        `${label.replace('로 시작하기', '').replace('으로 시작하기', '')} 로그인은 키가 아직 없습니다.\n\n리다이렉트 URI\n${redirectUri()}\n\n개발용 로그인으로 지금 끝까지 쓸 수 있습니다.`,
      );
      return;
    }
    setBusy(provider);
    const result = await signInWithProvider(provider);
    if ('error' in result) {
      setBusy(null);
      Alert.alert('로그인', result.error);
      return;
    }
    await login(result.user);
    setBusy(null);
  };

  const startMock = async () => {
    setBusy('mock');
    await login(mockUser(name));
    setBusy(null);
  };

  return (
    <View style={[styles.screen, { paddingTop: insets.top + 28, paddingBottom: insets.bottom + 20 }]}>
      <View style={styles.column}>
        <View style={styles.brand}>
          <View style={styles.mark}>
            <View style={styles.markCore} />
          </View>
          <BlurReveal style={styles.word}>
            in<Text style={styles.wordAccent}>Place</Text>
          </BlurReveal>
          <Typewriter text={'가본 곳은 회색으로,\n마음에 든 곳은 색으로.'} style={styles.tag} />
        </View>

        <View style={styles.actions}>
          {PROVIDERS.map((provider) => {
            const ready = providerReady(provider.id);
            const loading = busy === provider.id;
            return (
              <Pressable
                key={provider.id}
                accessibilityRole="button"
                disabled={busy !== null}
                onPress={() => void startProvider(provider.id, provider.label)}
                style={({ pressed }) => [styles.social, pressed && styles.pressed]}
              >
                {loading ? <ActivityIndicator color={theme.text} /> : <Text style={styles.socialLabel}>{provider.label}</Text>}
                <Text style={[styles.socialHint, ready && styles.socialReady]}>{ready ? '연결됨' : '키 필요'}</Text>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.dev}>
          <Text style={styles.devTitle}>개발용 로그인</Text>
          <Text style={styles.devCopy}>소셜 키가 없어도 사진, 핀, 안개 지도를 끝까지 써볼 수 있습니다. 이름은 이 기기에만 저장됩니다.</Text>
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder="이름"
            placeholderTextColor={theme.textDim}
            style={styles.input}
            maxLength={24}
          />
          <Pressable
            accessibilityRole="button"
            disabled={busy !== null}
            onPress={() => void startMock()}
            style={({ pressed }) => [styles.mock, pressed && styles.pressed]}
          >
            {busy === 'mock' ? <ActivityIndicator color={theme.onAccent} /> : <Text style={styles.mockLabel}>들어가기</Text>}
          </Pressable>
        </View>
      </View>
    </View>
  );
}

function makeStyles(theme: ThemeTokens) {
  return StyleSheet.create({
  screen: { flex: 1, backgroundColor: theme.bg, alignItems: 'center' },
  column: { width: '100%', maxWidth: 460, flex: 1, paddingHorizontal: 24, justifyContent: 'space-between' },
  brand: { gap: 14, paddingTop: 24 },
  mark: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: theme.bgElevated,
    borderWidth: 1,
    borderColor: theme.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  markCore: { width: 12, height: 12, borderRadius: 6, backgroundColor: theme.accent },
  word: { color: theme.text, fontSize: 40, fontWeight: '700', letterSpacing: -1 },
  wordAccent: { color: theme.accent },
  tag: { color: theme.textMuted, fontSize: 17, lineHeight: 25 },
  actions: { gap: 10 },
  social: {
    minHeight: 52,
    borderRadius: 14,
    backgroundColor: theme.bgElevated,
    borderWidth: 1,
    borderColor: theme.line,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  socialLabel: { color: theme.text, fontSize: 16, fontWeight: '600' },
  socialHint: { color: theme.textDim, fontSize: 12 },
  socialReady: { color: theme.accent },
  pressed: { opacity: 0.72 },
  dev: {
    gap: 10,
    padding: 16,
    borderRadius: 18,
    backgroundColor: theme.bgElevated,
    borderWidth: 1,
    borderColor: theme.line,
  },
  devTitle: { color: theme.text, fontSize: 15, fontWeight: '700' },
  devCopy: { color: theme.textMuted, fontSize: 13, lineHeight: 19 },
  input: {
    minHeight: 46,
    borderRadius: 12,
    paddingHorizontal: 12,
    color: theme.text,
    backgroundColor: theme.bg,
    borderWidth: 1,
    borderColor: theme.line,
  },
  mock: {
    minHeight: 48,
    borderRadius: 12,
    backgroundColor: theme.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mockLabel: { color: theme.onAccent, fontSize: 16, fontWeight: '700' },
  });
}
