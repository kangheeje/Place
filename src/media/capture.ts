import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';

export type CaptureResult =
  | { status: 'photo'; uri: string }
  | { status: 'cancelled' }
  | { status: 'unavailable' };

export async function capturePhoto(): Promise<CaptureResult> {
  try {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) return { status: 'unavailable' };
    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ['images'],
      quality: 0.7,
    });
    if (result.canceled) return { status: 'cancelled' };
    const uri = result.assets[0]?.uri;
    return uri ? { status: 'photo', uri } : { status: 'unavailable' };
  } catch {
    return { status: 'unavailable' };
  }
}

export async function pickLibraryPhoto(): Promise<string | null> {
  try {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted && Platform.OS !== 'web') return null;
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.7,
    });
    if (result.canceled) return null;
    return result.assets[0]?.uri ?? null;
  } catch {
    return null;
  }
}

/** Used when this browser has no camera. The photo still carries the current coordinates. */
export function stampedPhoto(latitude: number, longitude: number, accent = '#09555B'): string {
  if (typeof document === 'undefined') return '';
  const canvas = document.createElement('canvas');
  canvas.width = 900;
  canvas.height = 1200;
  const context = canvas.getContext('2d');
  if (!context) return '';
  context.fillStyle = '#E6E0D2';
  context.fillRect(0, 0, 900, 1200);
  context.fillStyle = accent;
  context.beginPath();
  context.arc(450, 500, 72, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = '#243024';
  context.font = '40px sans-serif';
  context.textAlign = 'center';
  context.fillText('inPlace', 450, 660);
  context.fillStyle = '#4E5746';
  context.font = '24px sans-serif';
  context.fillText(`${latitude.toFixed(4)}, ${longitude.toFixed(4)}`, 450, 720);
  context.fillText(new Date().toLocaleString('ko-KR'), 450, 764);
  return canvas.toDataURL('image/jpeg', 0.86);
}
