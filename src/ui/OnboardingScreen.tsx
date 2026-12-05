import { useMemo, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { sampleMemories } from '../demo/samples';
import { LIBRARY_SCAN_LIMIT } from '../domain/constants';
import { chooseImageFiles, photosFromFiles, scanLibrary } from '../media/scanLibrary';
import type { ThemeTokens } from '../domain/themes';
import { useAppState } from '../state/AppState';
import { useTheme } from './useTheme';
import { playCue } from './cues';
import { BlurReveal, Count } from './textMotion';

type Phase = 'ask' | 'scanning' | 'result';

export function OnboardingScreen() {
  const insets = useSafeAreaInsets();
  const { importPhotos, completeOnboarding } = useAppState();
  const theme = useTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const [phase, setPhase] = useState<Phase>('ask');
  const [progress, setProgress] = useState({ scanned: 0, found: 0 });
  const [message, setMessage] = useState('');
  const [detail, setDetail] = useState('');
  const [counts, setCounts] = useState<{ photos: number; places: number } | null>(null);

  const finishImport = async (photos: Parameters<typeof importPhotos>[0], intro: string) => {
    const result = await importPhotos(photos);
    if (result.addedPhotos > 0) void playCue('reveal');
    setMessage(intro);
    setCounts(result.addedPhotos > 0 ? { photos: result.addedPhotos, places: result.addedPlaces } : null);
    setDetail(result.addedPhotos > 0 ? '' : '새로 가져온 사진은 없습니다. 같은 사진은 다시 넣지 않습니다.');
    setPhase('result');
  };

  const scan = async () => {
    setPhase('scanning');
    setProgress({ scanned: 0, found: 0 });
    const result = await scanLibrary((scanned, found) => setProgress({ scanned, found }));
    if (result.unavailable === 'denied') {
      setCounts(null);
      setMessage('사진 보관함을 열 수 없습니다');
      setDetail('권한을 허용하면 위치 정보가 있는 사진만 가져옵니다. 없어도 지도에서 바로 기록을 남길 수 있습니다.');
      setPhase('result');
      return;
    }
    if (result.unavailable === 'error') {
      setCounts(null);
      setMessage('사진을 살펴보지 못했습니다');
      setDetail('보관함 스캔에 실패했습니다. 예시 기억으로 안개 지도를 먼저 볼 수 있습니다.');
      setPhase('result');
      return;
    }
    if (result.photos.length === 0) {
      setCounts(null);
      setMessage('위치 정보가 있는 사진이 없습니다');
      setDetail('최근 사진에서 GPS가 있는 항목만 기억으로 남깁니다.');
      setPhase('result');
      return;
    }
    const cap = result.truncated ? ` 최근 ${LIBRARY_SCAN_LIMIT}장까지 살펴봤습니다.` : '';
    await finishImport(result.photos, `사진을 가져왔습니다.${cap}`);
  };

  const pickFiles = async () => {
    const files = await chooseImageFiles();
    if (files.length === 0) return;
    setPhase('scanning');
    const photos = await photosFromFiles(files);
    if (photos.length === 0) {
      setCounts(null);
      setMessage('위치 정보가 없는 파일입니다');
      setDetail('EXIF에 GPS가 있는 사진만 가져옵니다.');
      setPhase('result');
      return;
    }
    await finishImport(photos, '파일에서 기억을 가져왔습니다.');
  };

  const loadSamples = async () => {
    setPhase('scanning');
    await finishImport(sampleMemories(), '체험용 예시를 불러왔습니다.');
  };

  return (
    <View style={[styles.screen, { paddingTop: insets.top + 28, paddingBottom: insets.bottom + 24 }]}>
      <View style={styles.column}>
        <View style={styles.preview}>
          <View style={styles.fog} />
          <View style={styles.cleared} />
          <View style={[styles.color, { backgroundColor: theme.accent }]} />
        </View>
        <BlurReveal style={styles.title}>사진으로 안개 걷어내기</BlurReveal>
        <Text style={styles.copy}>
          처음 한 번, 위치 정보가 있는 사진을 살펴볼까요. 그 자리는 방문한 곳이 되어 안개가 걷히고, 평가는 비워 둡니다. 핀은 인 또는 아웃을 고른 뒤에만 생깁니다.
        </Text>

        {phase === 'scanning' ? (
          <View style={styles.status}>
            <ActivityIndicator color={theme.accent} />
            <Text style={styles.statusText}>
              {progress.scanned > 0 ? `${progress.scanned}장을 살펴보는 중 · 위치 있는 사진 ${progress.found}장` : '사진을 살펴보는 중'}
            </Text>
          </View>
        ) : null}

        {phase === 'result' ? (
          <View style={styles.status}>
            <Text style={styles.resultTitle}>{message}</Text>
            {counts ? (
              <Text style={styles.statusText}>
                <Count value={counts.photos} />장을 <Count value={counts.places} />곳에 남겼습니다. 평가는 비워 두었고 핀은 만들지 않았습니다. 안개만 걷힙니다.
              </Text>
            ) : (
              <Text style={styles.statusText}>{detail}</Text>
            )}
          </View>
        ) : null}

        <View style={styles.actions}>
          {phase !== 'result' && Platform.OS !== 'web' ? (
            <Pressable accessibilityRole="button" disabled={phase === 'scanning'} onPress={() => void scan()} style={styles.primary}>
              <Text style={styles.primaryLabel}>사진 보관함 살펴보기</Text>
            </Pressable>
          ) : null}
          {phase !== 'result' && Platform.OS === 'web' ? (
            <Pressable accessibilityRole="button" disabled={phase === 'scanning'} onPress={() => void pickFiles()} style={styles.primary}>
              <Text style={styles.primaryLabel}>위치 있는 사진 파일 선택</Text>
            </Pressable>
          ) : null}
          {phase === 'result' ? (
            <Pressable accessibilityRole="button" onPress={() => void completeOnboarding()} style={styles.primary}>
              <Text style={styles.primaryLabel}>지도로 이동</Text>
            </Pressable>
          ) : null}
          {phase !== 'scanning' ? (
            <Pressable accessibilityRole="button" onPress={() => void loadSamples()} style={styles.secondary}>
              <Text style={styles.secondaryLabel}>체험용 예시로 둘러보기</Text>
            </Pressable>
          ) : null}
          {phase !== 'result' ? (
            <Pressable accessibilityRole="button" disabled={phase === 'scanning'} onPress={() => void completeOnboarding()} style={styles.ghost}>
              <Text style={styles.ghostLabel}>나중에</Text>
            </Pressable>
          ) : null}
        </View>
      </View>
    </View>
  );
}

function makeStyles(theme: ThemeTokens) {
  return StyleSheet.create({
  screen: { flex: 1, backgroundColor: theme.bg, alignItems: 'center' },
  column: { width: '100%', maxWidth: 480, flex: 1, paddingHorizontal: 24, gap: 16 },
  preview: {
    height: 148,
    borderRadius: 22,
    backgroundColor: theme.fog,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: theme.line,
  },
  fog: { ...StyleSheet.absoluteFill },
  cleared: {
    position: 'absolute',
    width: 150,
    height: 150,
    borderRadius: 75,
    left: 48,
    top: 18,
    backgroundColor: '#8A8A90',
  },
  color: {
    position: 'absolute',
    width: 72,
    height: 72,
    borderRadius: 36,
    left: 86,
    top: 56,
  },
  title: { color: theme.text, fontSize: 28, fontWeight: '700', letterSpacing: -0.4 },
  copy: { color: theme.textMuted, fontSize: 15, lineHeight: 23 },
  status: { gap: 8, paddingVertical: 8 },
  resultTitle: { color: theme.text, fontSize: 16, fontWeight: '700' },
  statusText: { color: theme.textMuted, fontSize: 14, lineHeight: 21 },
  actions: { marginTop: 'auto', gap: 10 },
  primary: {
    minHeight: 52,
    borderRadius: 14,
    backgroundColor: theme.accent,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  primaryLabel: { color: theme.onAccent, fontSize: 16, fontWeight: '700', textAlign: 'center' },
  secondary: {
    minHeight: 48,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: theme.line,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.bgElevated,
  },
  secondaryLabel: { color: theme.text, fontSize: 15, fontWeight: '600' },
  ghost: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  ghostLabel: { color: theme.textDim, fontSize: 15 },
  });
}
