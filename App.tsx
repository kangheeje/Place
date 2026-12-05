import { useEffect } from 'react';
import { ActivityIndicator, Platform, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AppStateProvider, useAppState } from './src/state/AppState';
import { theme } from './src/theme';
import { LoginScreen } from './src/ui/LoginScreen';
import { MapScreen } from './src/ui/MapScreen';
import { OnboardingScreen } from './src/ui/OnboardingScreen';

function Root() {
  const { ready, user, settings } = useAppState();
  if (!ready || (user && !settings)) {
    return (
      <View style={{ flex: 1, backgroundColor: theme.bg, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color={theme.red} />
      </View>
    );
  }
  if (!user || !settings) return <LoginScreen />;
  if (!settings.onboardingComplete) return <OnboardingScreen />;
  return <MapScreen />;
}

export default function App() {
  useEffect(() => {
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      document.title = 'inPlace';
      const style = document.createElement('style');
      style.textContent = [
        'html,body,#root{height:100%;background:#0E0E10;margin:0}',
        'button:focus-visible,a:focus-visible,[role="button"]:focus-visible{outline:2px solid #E10600;outline-offset:2px}',
        '@media (prefers-reduced-motion: reduce){*{animation:none!important;transition:none!important}}',
      ].join('');
      document.head.appendChild(style);
    }
  }, []);

  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <AppStateProvider>
        <View style={{ flex: 1, height: '100%', backgroundColor: theme.bg }}>
          <Root />
        </View>
      </AppStateProvider>
    </SafeAreaProvider>
  );
}
