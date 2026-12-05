import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { useMemo } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import type { ThemeTokens } from '../domain/themes';
import { useTheme } from './useTheme';

export function VoiceNote({ uri, label }: { uri: string; label: string }) {
  const theme = useTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const player = useAudioPlayer(uri);
  const status = useAudioPlayerStatus(player);
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => {
        if (status.playing) player.pause();
        else player.play();
      }}
      style={styles.button}
    >
      <Text style={styles.dot}>●</Text>
      <Text style={styles.label}>{status.playing ? '일시정지' : label}</Text>
    </Pressable>
  );
}

function makeStyles(theme: ThemeTokens) {
  return StyleSheet.create({
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    alignSelf: 'flex-start',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 999,
    backgroundColor: theme.bgElevated,
    borderWidth: 1,
    borderColor: theme.line,
  },
  dot: { color: theme.accent, fontSize: 10 },
  label: { color: theme.text, fontSize: 14 },
  });
}
