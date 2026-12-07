export type MapCircle = {
  latitude: number;
  longitude: number;
  radiusM: number;
};

export type MapHalo = {
  latitude: number;
  longitude: number;
  innerM: number;
  outerM: number;
};

export type MapPin = {
  id: string;
  latitude: number;
  longitude: number;
  rating: 'in' | 'out';
};

export type MapPoint = {
  latitude: number;
  longitude: number;
};

export type CameraCommand = 'none' | 'jump' | 'ease' | 'fit';

export type MapStateMessage = {
  type: 'state';
  visited: MapCircle[];
  halos: MapHalo[];
  pins: MapPin[];
  user: MapPoint | null;
  camera: CameraCommand;
  fitPoints: MapPoint[];
  accent: string;
};

export type MapEvent =
  | { type: 'ready' }
  | { type: 'error'; message: string }
  | { type: 'pin'; id: string }
  | { type: 'tap'; latitude: number; longitude: number }
  | { type: 'view'; latitude: number; longitude: number; gesture: boolean };

export function parseMapEvent(raw: string): MapEvent | null {
  try {
    const parsed = JSON.parse(raw) as MapEvent;
    if (!parsed || typeof parsed !== 'object' || !('type' in parsed)) return null;
    return parsed;
  } catch {
    return null;
  }
}
