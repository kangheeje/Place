import * as Location from 'expo-location';
import { useEffect, useRef, useState } from 'react';
import { DEFAULT_LATITUDE, DEFAULT_LONGITUDE } from '../domain/constants';
import type { LatLng, LocationMode } from '../domain/types';
import { enableBackgroundTracking, stopBackgroundTracking } from './trackTask';

export type Fix = LatLng & { accuracy: number | null };

type BackgroundState = 'unknown' | 'granted' | 'denied';

/**
 * The puck always follows a foreground watch when permission exists.
 * Fog along the path is recorded only in "always" mode.
 * Background updates need a development build; Expo Go falls back to the foreground watch.
 */
export function useUserLocation(
  mode: LocationMode,
  onTrack: (from: LatLng, to: LatLng) => void,
) {
  const [fix, setFix] = useState<Fix | null>(null);
  const [simulated, setSimulated] = useState(false);
  const [permission, setPermission] = useState<'unknown' | 'granted' | 'denied'>('unknown');
  const [background, setBackground] = useState<BackgroundState>('unknown');
  const onTrackRef = useRef(onTrack);
  onTrackRef.current = onTrack;
  const modeRef = useRef(mode);
  modeRef.current = mode;
  const fixRef = useRef<Fix | null>(null);

  useEffect(() => {
    let subscription: Location.LocationSubscription | null = null;
    let cancelled = false;
    const fallback = () => {
      const next = { latitude: DEFAULT_LATITUDE, longitude: DEFAULT_LONGITUDE, accuracy: null };
      fixRef.current = next;
      setFix(next);
      setSimulated(true);
      setPermission('denied');
    };

    (async () => {
      try {
        const foreground = await Location.requestForegroundPermissionsAsync();
        if (cancelled) return;
        if (!foreground.granted) {
          fallback();
          return;
        }
        setPermission('granted');
        const current = await Promise.race([
          Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
          new Promise<Location.LocationObject | null>((resolve) => setTimeout(() => resolve(null), 5000)),
        ]);
        if (cancelled) return;
        if (!current) {
          const next = { latitude: DEFAULT_LATITUDE, longitude: DEFAULT_LONGITUDE, accuracy: null };
          fixRef.current = next;
          setFix(next);
          setSimulated(true);
        } else {
          const next = {
            latitude: current.coords.latitude,
            longitude: current.coords.longitude,
            accuracy: current.coords.accuracy ?? null,
          };
          fixRef.current = next;
          setFix(next);
          setSimulated(false);
        }
        subscription = await Location.watchPositionAsync(
          { accuracy: Location.Accuracy.Balanced, distanceInterval: 20, timeInterval: 10_000 },
          (location) => {
            const point = {
              latitude: location.coords.latitude,
              longitude: location.coords.longitude,
              accuracy: location.coords.accuracy ?? null,
            };
            const previous = fixRef.current;
            fixRef.current = point;
            setFix(point);
            setSimulated(false);
            if (modeRef.current === 'always' && previous) onTrackRef.current(previous, point);
          },
        );
      } catch {
        if (!cancelled) fallback();
      }
    })();

    return () => {
      cancelled = true;
      subscription?.remove();
    };
  }, []);

  useEffect(() => {
    if (mode !== 'always' || permission !== 'granted') {
      setBackground('denied');
      void stopBackgroundTracking();
      return;
    }
    let cancelled = false;
    void enableBackgroundTracking().then((ok) => {
      if (!cancelled) setBackground(ok ? 'granted' : 'denied');
    });
    return () => {
      cancelled = true;
    };
  }, [mode, permission]);

  const moveTo = (latitude: number, longitude: number) => {
    const previous = fixRef.current;
    const next = { latitude, longitude, accuracy: null };
    fixRef.current = next;
    setFix(next);
    setSimulated(true);
    if (previous) onTrackRef.current(previous, next);
  };

  return { fix, simulated, permission, background, moveTo };
}
