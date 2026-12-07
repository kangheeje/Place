import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useAppState } from '../state/AppState';
import { MAP_HTML } from './mapHtml';
import { parseMapEvent, type MapCircle, type MapHalo, type MapPin, type MapPoint, type MapStateMessage } from './protocol';
import { useMapChannel } from './useMapChannel';

export type FogMapProps = {
  visited: MapCircle[];
  halos: MapHalo[];
  pins: MapPin[];
  user: MapPoint | null;
  fitPoints: MapPoint[];
  onPin: (id: string) => void;
  onTap: (latitude: number, longitude: number) => void;
  onView: (latitude: number, longitude: number) => void;
  channelRef?: (channel: { recenter: () => void; showMemories: () => void }) => void;
};

export function FogMap(props: FogMapProps) {
  const frameRef = useRef<HTMLIFrameElement>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [frameUrl, setFrameUrl] = useState<string | null>(null);
  const propsRef = useRef(props);
  propsRef.current = props;

  const send = (message: MapStateMessage) => {
    frameRef.current?.contentWindow?.postMessage(message, '*');
  };
  const accent = useAppState().theme.accent;
  const channel = useMapChannel(send, { ...props, ready, accent });
  const channelRef = useRef(channel);
  channelRef.current = channel;
  props.channelRef?.(channel);

  useEffect(() => {
    // A srcdoc iframe with a sandbox never finishes MapLibre's style load, so tiles
    // never arrive. A blob URL is a real document and the same map loads.
    const blob = new Blob([MAP_HTML], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    setFrameUrl(url);
    const onMessage = (event: MessageEvent) => {
      if (event.source !== frameRef.current?.contentWindow) return;
      const raw = typeof event.data === 'string' ? event.data : JSON.stringify(event.data);
      const message = parseMapEvent(raw);
      if (!message) return;
      if (message.type === 'ready') setReady(true);
      if (message.type === 'error') setError(message.message);
      if (message.type === 'pin') propsRef.current.onPin(message.id);
      if (message.type === 'tap') propsRef.current.onTap(message.latitude, message.longitude);
      if (message.type === 'view') {
        if (message.gesture) channelRef.current.onGesture();
        propsRef.current.onView(message.latitude, message.longitude);
      }
    };
    window.addEventListener('message', onMessage);
    return () => {
      window.removeEventListener('message', onMessage);
      URL.revokeObjectURL(url);
    };
  }, []);

  return (
    <View style={styles.fill}>
      {frameUrl ? (
        <iframe
          ref={frameRef}
          title="inPlace 지도"
          src={frameUrl}
          style={{ border: 'none', width: '100%', height: '100%', background: '#09090B' }}
        />
      ) : null}
      {!ready ? (
        <View style={styles.boot} pointerEvents="none">
          <Text style={styles.bootText}>{error ?? '지도를 준비하는 중'}</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: '#09090B' },
  boot: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
  },
  bootText: { color: '#E4E4E7', fontSize: 13 },
});
