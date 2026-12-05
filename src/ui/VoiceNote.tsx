import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { Pressable, StyleSheet, Text } from 'react-native';
import { theme } from '../theme';

export function VoiceNote({ uri, label }: { uri: string; label: string }) {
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
      <ViewDot />
      <Text style={styles.label}>{status.playing ? '일시정지' : label}</Text>
    </Pressable>
  );
}

function ViewDot() {
  return <Text style={styles.dot}>●</Text>;
}

const styles = StyleSheet.create({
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
  dot: { color: theme.red, fontSize: 10 },
  label: { color: theme.text, fontSize: 14 },
});
