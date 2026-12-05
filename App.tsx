import { useEffect, useRef, type ReactNode } from 'react';
import { AccessibilityInfo, Animated, Platform, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AppStateProvider, useAppState } from './src/state/AppState';
import { LoginScreen } from './src/ui/LoginScreen';
import { MapScreen } from './src/ui/MapScreen';
import { OnboardingScreen } from './src/ui/OnboardingScreen';

function ThemeFade({ themeId, children }: { themeId: string; children: ReactNode }) {
  const opacity = useRef(new Animated.Value(1)).current;
  const seen = useRef(themeId);
  useEffect(() => {
    if (seen.current === themeId) return;
    seen.current = themeId;
    let stop = false;
    void AccessibilityInfo.isReduceMotionEnabled().then((reduce) => {
      if (stop || reduce) return;
      opacity.setValue(0.9);
      Animated.timing(opacity, { toValue: 1, duration: 180, useNativeDriver: true }).start();
    });
    return () => {
      stop = true;
    };
  }, [opacity, themeId]);
  return <Animated.View style={{ flex: 1, opacity }}>{children}</Animated.View>;
}

function Root() {
  const { ready, user, settings, theme } = useAppState();
  const onMap = Boolean(user && settings?.onboardingComplete);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    document.title = 'inPlace';
    document.documentElement.style.background = theme.bg;
    document.body.style.background = theme.bg;
    let style = document.getElementById('inplace-theme');
    if (!style) {
      style = document.createElement('style');
      style.id = 'inplace-theme';
      document.head.appendChild(style);
    }
    style.textContent = [
      'html,body,#root{height:100%;margin:0}',
      `button:focus-visible,a:focus-visible,[role="button"]:focus-visible{outline:2px solid ${theme.accent};outline-offset:2px}`,
      '@media (prefers-reduced-motion: reduce){*{animation:none!important;transition:none!important}}',
    ].join('');
  }, [theme]);

  if (!ready || (user && !settings)) return null;
  return (
    <ThemeFade themeId={theme.id}>
      <StatusBar style={onMap ? 'light' : 'dark'} />
      <View style={{ flex: 1, height: '100%', backgroundColor: theme.bg }}>
        {!user || !settings ? <LoginScreen /> : !settings.onboardingComplete ? <OnboardingScreen /> : <MapScreen />}
      </View>
    </ThemeFade>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <AppStateProvider>
        <Root />
      </AppStateProvider>
    </SafeAreaProvider>
  );
}
