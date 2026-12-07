import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';

const sources = {
  shutter: require('../../assets/sfx/shutter.wav'),
  pinIn: require('../../assets/sfx/pin-in.wav'),
  pinOut: require('../../assets/sfx/pin-out.wav'),
  reveal: require('../../assets/sfx/reveal.wav'),
} as const;

export type CueName = keyof typeof sources;

const players = new Map<CueName, AudioPlayer>();

/** UI ticks only. playsInSilentMode stays off so the ringer switch wins. */
export async function playCue(name: CueName): Promise<void> {
  try {
    await setAudioModeAsync({ playsInSilentMode: false });
    let player = players.get(name);
    if (!player) {
      player = createAudioPlayer(sources[name]);
      players.set(name, player);
    }
    await player.seekTo(0);
    player.play();
  } catch {
    // A missing output must not block the save.
  }
}
