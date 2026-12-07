import { useEffect, useRef, useState } from 'react';
import type { CameraCommand, MapCircle, MapHalo, MapPin, MapPoint, MapStateMessage } from './protocol';

type ChannelInput = {
  ready: boolean;
  visited: MapCircle[];
  halos: MapHalo[];
  pins: MapPin[];
  user: MapPoint | null;
  fitPoints: MapPoint[];
  accent: string;
};

export function useMapChannel(send: (message: MapStateMessage) => void, input: ChannelInput) {
  const sendRef = useRef(send);
  sendRef.current = send;
  const follow = useRef(true);
  const [recenterToken, setRecenterToken] = useState(0);
  const [fitToken, setFitToken] = useState(0);
  const appliedRecenter = useRef(0);
  const appliedFit = useRef(0);
  const previousUser = useRef<string | null>(null);

  const visited = input.visited;
  const halos = input.halos;
  const pins = input.pins;
  const user = input.user;
  const fitPoints = input.fitPoints;
  const accent = input.accent;
  const ready = input.ready;

  useEffect(() => {
    if (!ready) return;
    const userKey = user ? `${user.latitude.toFixed(5)},${user.longitude.toFixed(5)}` : null;
    let camera: CameraCommand = 'none';
    if (fitToken !== appliedFit.current) {
      camera = 'fit';
      appliedFit.current = fitToken;
    } else if (recenterToken !== appliedRecenter.current) {
      camera = 'ease';
      appliedRecenter.current = recenterToken;
    } else if (follow.current && userKey && userKey !== previousUser.current) {
      camera = 'jump';
    }
    previousUser.current = userKey;
    sendRef.current({
      type: 'state',
      visited,
      halos,
      pins,
      user,
      camera,
      fitPoints,
      accent,
    });
  }, [ready, visited, halos, pins, user, fitPoints, accent, recenterToken, fitToken]);

  return {
    onGesture() {
      follow.current = false;
    },
    recenter() {
      follow.current = true;
      setRecenterToken((value) => value + 1);
    },
    showMemories() {
      follow.current = false;
      setFitToken((value) => value + 1);
    },
  };
}
