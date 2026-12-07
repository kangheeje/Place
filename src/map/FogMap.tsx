import { useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { WebView, type WebViewProps } from 'react-native-webview';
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
  const webRef = useRef<WebView<WebViewProps>>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const send = (message: MapStateMessage) => {
    webRef.current?.injectJavaScript(`window.__fromHost(${JSON.stringify(message)}); true;`);
  };
  const accent = useAppState().theme.accent;
  const channel = useMapChannel(send, { ...props, ready, accent });
  props.channelRef?.(channel);

  return (
    <View style={styles.fill}>
      <WebView<WebViewProps>
        ref={webRef}
        style={styles.fill}
        originWhitelist={['*']}
        source={{ html: MAP_HTML, baseUrl: 'https://inplace.local' }}
        javaScriptEnabled
        domStorageEnabled
        androidLayerType="hardware"
        setSupportMultipleWindows={false}
        onShouldStartLoadWithRequest={(request) => {
          const url = request.url;
          return url.startsWith('about:blank') || url.startsWith('data:') || url.startsWith('https://inplace.local');
        }}
        onMessage={(event) => {
          const message = parseMapEvent(event.nativeEvent.data);
          if (!message) return;
          if (message.type === 'ready') setReady(true);
          if (message.type === 'error' && !ready) setError(message.message);
          if (message.type === 'pin') props.onPin(message.id);
          if (message.type === 'tap') props.onTap(message.latitude, message.longitude);
          if (message.type === 'view') {
            if (message.gesture) channel.onGesture();
            props.onView(message.latitude, message.longitude);
          }
        }}
      />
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
    backgroundColor: 'rgba(9,9,11,0.35)',
  },
  bootText: { color: '#E4E4E7', fontSize: 13 },
});
