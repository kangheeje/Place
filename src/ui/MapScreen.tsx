import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  AccessibilityInfo,
  Alert,
  Animated,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { resolveMedia } from '../data/mediaStore';
import { PLACE_TAP_RADIUS_M } from '../domain/constants';
import { buildFogModel } from '../domain/fog';
import { haversineMeters } from '../domain/geo';
import { findNearestPlace, photosForPlace, visitsForPlace } from '../domain/memory';
import type { PinFilter, Rating } from '../domain/types';
import { FogMap } from '../map/FogMap';
import { capturePhoto, pickLibraryPhoto, stampedPhoto } from '../media/capture';
import { useUserLocation } from '../location/useUserLocation';
import { useAppState } from '../state/AppState';
import type { ThemeTokens } from '../domain/themes';
import { pressed } from '../theme';
import { useTheme } from './useTheme';
import { playCue } from './cues';
import { confirmAction } from './confirm';
import { DetailSheet } from './DetailSheet';
import { sampleMemories } from '../demo/samples';
import { SaveSheet } from './SaveSheet';
import { SettingsSheet } from './SettingsSheet';

type SaveDraft = {
  title: string;
  latitude: number;
  longitude: number;
  photoUri: string | null;
  stamped: boolean;
  note: string | null;
  source: 'camera' | 'pin';
  initialRating: Rating;
};

type Sheet = { kind: 'save'; draft: SaveDraft } | { kind: 'detail'; placeId: string } | { kind: 'settings' } | null;

function SheetMotion({ children }: { children: ReactNode }) {
  const opacity = useRef(new Animated.Value(1)).current;
  const shift = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    let stop = false;
    void AccessibilityInfo.isReduceMotionEnabled().then((reduce) => {
      if (stop || reduce) return;
      opacity.setValue(0);
      shift.setValue(12);
      Animated.parallel([
        Animated.timing(opacity, { toValue: 1, duration: 180, useNativeDriver: true }),
        Animated.timing(shift, { toValue: 0, duration: 180, useNativeDriver: true }),
      ]).start();
    });
    return () => {
      stop = true;
    };
  }, [opacity, shift]);
  return <Animated.View style={{ opacity, transform: [{ translateY: shift }] }}>{children}</Animated.View>;
}

const FILTERS: { id: PinFilter; label: string }[] = [
  { id: 'in', label: '인' },
  { id: 'out', label: '아웃' },
  { id: 'all', label: '전체' },
];

export function MapScreen() {
  const insets = useSafeAreaInsets();
  const app = useAppState();
  const theme = useTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const user = app.user!;
  const settings = app.settings!;
  const location = useUserLocation(settings.locationMode, (from, to) => {
    void app.recordMovement(from, to);
  });
  const [sheet, setSheet] = useState<Sheet>(null);
  const [busy, setBusy] = useState(false);
  const [media, setMedia] = useState<Record<string, string>>({});
  const [mapCenter, setMapCenter] = useState<{ latitude: number; longitude: number } | null>(null);
  const mapActions = useRef<{ recenter: () => void; showMemories: () => void } | null>(null);

  const model = useMemo(
    () => buildFogModel(app.memory, user.id, settings.locationMode, settings.pinFilter),
    [app.memory, user.id, settings.locationMode, settings.pinFilter],
  );
  const fitPoints = useMemo(
    () => app.memory.places.map((place) => ({ latitude: place.latitude, longitude: place.longitude })),
    [app.memory.places],
  );

  const detailPlace = sheet?.kind === 'detail' ? app.memory.places.find((place) => place.id === sheet.placeId) ?? null : null;
  const detailVisits = detailPlace ? visitsForPlace(app.memory, detailPlace.id) : [];
  const detailPhotos = detailPlace ? photosForPlace(app.memory, detailPlace.id) : [];

  const detailId = sheet?.kind === 'detail' ? sheet.placeId : null;
  useEffect(() => {
    if (!detailId) return;
    let cancelled = false;
    const photos = photosForPlace(app.memory, detailId);
    const visits = visitsForPlace(app.memory, detailId);
    void (async () => {
      const entries = await Promise.all([
        ...photos.map(async (photo) => [photo.id, await resolveMedia(photo.uri)] as const),
        ...visits
          .filter((visit) => visit.voiceMemoUri)
          .map(async (visit) => [visit.id, await resolveMedia(visit.voiceMemoUri ?? '')] as const),
      ]);
      if (!cancelled) setMedia(Object.fromEntries(entries));
    })();
    return () => {
      cancelled = true;
    };
  }, [detailId, app.memory]);

  const openSave = (draft: SaveDraft) => setSheet({ kind: 'save', draft });

  const requireFix = () => {
    if (location.fix) return location.fix;
    Alert.alert('위치', '현재 위치를 아직 찾지 못했습니다.');
    return null;
  };

  const onCamera = async () => {
    const fix = requireFix();
    if (!fix) return;
    const captured = await capturePhoto();
    if (captured.status === 'cancelled') return;
    if (captured.status === 'photo') {
      openSave({
        title: '사진으로 남기기',
        latitude: fix.latitude,
        longitude: fix.longitude,
        photoUri: captured.uri,
        stamped: false,
        note: null,
        source: 'camera',
        initialRating: 'unrated',
      });
      return;
    }
    if (Platform.OS === 'web') {
      openSave({
        title: '사진으로 남기기',
        latitude: fix.latitude,
        longitude: fix.longitude,
        photoUri: stampedPhoto(fix.latitude, fix.longitude),
        stamped: true,
        note: null,
        source: 'camera',
        initialRating: 'unrated',
      });
      return;
    }
    const picked = await pickLibraryPhoto();
    if (!picked) {
      Alert.alert('카메라', '카메라를 사용할 수 없습니다.');
      return;
    }
    openSave({
      title: '사진으로 남기기',
      latitude: fix.latitude,
      longitude: fix.longitude,
      photoUri: picked,
      stamped: false,
      note: '카메라 대신 보관함의 사진을 이 위치에 남깁니다.',
      source: 'camera',
      initialRating: 'unrated',
    });
  };

  const onPin = () => {
    const fix = requireFix();
    if (!fix) return;
    openSave({
      title: '핀으로 남기기',
      latitude: fix.latitude,
      longitude: fix.longitude,
      photoUri: null,
      stamped: false,
      note: null,
      source: 'pin',
      initialRating: 'unrated',
    });
  };

  const onRevisit = () => {
    if (!detailPlace || !location.fix) return;
    const distance = haversineMeters(location.fix, detailPlace);
    const here = distance <= 150;
    openSave({
      title: '다시 기록',
      latitude: here ? location.fix.latitude : detailPlace.latitude,
      longitude: here ? location.fix.longitude : detailPlace.longitude,
      photoUri: null,
      stamped: false,
      note: here ? '지금 위치에서 다시 기록합니다.' : '이 좌표에 새 기록을 남깁니다.',
      source: 'pin',
      initialRating: detailPlace.rating,
    });
  };

  const submit = async (input: { rating: Rating; textMemo: string; voiceMemoUri: string | null }) => {
    if (sheet?.kind !== 'save') return;
    setBusy(true);
    try {
      await app.saveVisit({
        latitude: sheet.draft.latitude,
        longitude: sheet.draft.longitude,
        source: sheet.draft.photoUri ? 'camera' : sheet.draft.source,
        rating: input.rating,
        textMemo: input.textMemo,
        voiceMemoUri: input.voiceMemoUri,
        photoUri: sheet.draft.photoUri,
      });
      const cue = sheet.draft.photoUri
        ? 'shutter'
        : input.rating === 'in'
          ? 'pinIn'
          : input.rating === 'out'
            ? 'pinOut'
            : 'reveal';
      void playCue(cue);
      setSheet(null);
    } catch {
      Alert.alert('저장', '기록을 저장하지 못했습니다.');
    } finally {
      setBusy(false);
    }
  };

  const addPhotoToDraft = async () => {
    if (sheet?.kind !== 'save' || !location.fix) return;
    const captured = await capturePhoto();
    let uri = captured.status === 'photo' ? captured.uri : null;
    let stamped = false;
    if (!uri && captured.status === 'unavailable' && Platform.OS === 'web') {
      uri = stampedPhoto(sheet.draft.latitude, sheet.draft.longitude, theme.accent);
      stamped = true;
    }
    if (!uri && captured.status === 'unavailable') uri = await pickLibraryPhoto();
    if (!uri) return;
    setSheet({ kind: 'save', draft: { ...sheet.draft, photoUri: uri, stamped, source: 'camera' } });
  };

  return (
    <View style={styles.screen}>
      <FogMap
        visited={model.visited}
        halos={model.halos}
        pins={model.pins.map((pin) => ({
          id: pin.placeId,
          latitude: pin.latitude,
          longitude: pin.longitude,
          rating: pin.rating,
        }))}
        user={location.fix}
        fitPoints={fitPoints}
        channelRef={(channel) => {
          mapActions.current = channel;
        }}
        onPin={(id) => setSheet({ kind: 'detail', placeId: id })}
        onTap={(latitude, longitude) => {
          const place = findNearestPlace(app.memory.places, user.id, latitude, longitude, PLACE_TAP_RADIUS_M);
          if (place) setSheet({ kind: 'detail', placeId: place.id });
        }}
        onView={(latitude, longitude) => setMapCenter({ latitude, longitude })}
      />

      <View style={[styles.top, { paddingTop: insets.top + 10 }]} pointerEvents="box-none">
        <View style={styles.word}>
          <View style={styles.dot} />
          <Text style={styles.wordText}>inPlace</Text>
        </View>
        <View style={styles.filters}>
          {FILTERS.map((filter) => {
            const selected = settings.pinFilter === filter.id;
            return (
              <Pressable
                key={filter.id}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                hitSlop={6}
                onPress={() => void app.setFilter(filter.id)}
                style={({ pressed: down }) => [styles.filter, selected && styles.filterSelected, pressed(down)]}
              >
                <Text style={[styles.filterText, selected && styles.filterTextOn]}>{filter.label}</Text>
              </Pressable>
            );
          })}
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="설정"
          hitSlop={6}
          onPress={() => setSheet({ kind: 'settings' })}
          style={({ pressed: down }) => [styles.gear, pressed(down)]}
        >
          <Text style={styles.gearText}>설정</Text>
        </Pressable>
      </View>

      {!sheet ? <View style={[styles.bottom, { paddingBottom: insets.bottom + 16 }]} pointerEvents="box-none">
        {model.visited.length === 0 ? (
          <View style={styles.hint}>
            <Text style={styles.hintText}>사진이나 핀을 남기면 이 자리의 안개가 걷힙니다.</Text>
          </View>
        ) : (
          <View style={styles.legend}>
            <View style={styles.legendRed} />
            <Text style={styles.legendText}>인</Text>
            <View style={styles.legendBlack} />
            <Text style={styles.legendText}>아웃</Text>
          </View>
        )}
        <View style={styles.chips}>
          {location.simulated ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                if (mapCenter) location.moveTo(mapCenter.latitude, mapCenter.longitude);
              }}
              style={({ pressed: down }) => [styles.chip, pressed(down)]}
            >
              <Text style={styles.chipText}>이 화면으로 이동</Text>
            </Pressable>
          ) : null}
          {fitPoints.length > 0 ? (
            <Pressable accessibilityRole="button" onPress={() => mapActions.current?.showMemories()} style={({ pressed: down }) => [styles.chip, pressed(down)]}>
              <Text style={styles.chipText}>기록 보기</Text>
            </Pressable>
          ) : null}
        </View>
        <View style={styles.dock}>
          <Pressable accessibilityRole="button" accessibilityLabel="핀 남기기" onPress={onPin} style={({ pressed: down }) => [styles.sideButton, pressed(down)]}>
            <Text style={styles.sideLabel}>핀</Text>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="사진 찍기" onPress={() => void onCamera()} style={({ pressed: down }) => [styles.camera, pressed(down)]}>
            <View style={styles.shutter} />
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="내 위치로" onPress={() => mapActions.current?.recenter()} style={({ pressed: down }) => [styles.sideButton, pressed(down)]}>
            <Text style={styles.sideLabel}>내 위치</Text>
          </Pressable>
        </View>
      </View> : null}

      {sheet ? (
        <View style={styles.overlay}>
          <Pressable
            style={styles.scrim}
            onPress={() => {
              if (sheet.kind !== 'save') setSheet(null);
            }}
          />
          <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.sheetWrap}>
            <SheetMotion>
            {sheet.kind === 'save' ? (
              <SaveSheet
                title={sheet.draft.title}
                latitude={sheet.draft.latitude}
                longitude={sheet.draft.longitude}
                photoUri={sheet.draft.photoUri}
                stamped={sheet.draft.stamped}
                note={sheet.draft.note}
                busy={busy}
                initialRating={sheet.draft.initialRating}
                onAddPhoto={() => void addPhotoToDraft()}
                onClose={() => setSheet(null)}
                onSubmit={(input) => void submit(input)}
              />
            ) : null}
            {sheet.kind === 'detail' && detailPlace ? (
              <DetailSheet
                place={detailPlace}
                visits={detailVisits}
                photos={detailPhotos}
                media={media}
                onClose={() => setSheet(null)}
                onRevisit={onRevisit}
              />
            ) : null}
            {sheet.kind === 'settings' ? (
              <SettingsSheet
                user={user}
                mode={settings.locationMode}
                background={location.background}
                themeId={theme.id}
                accent={app.accent}
                onTheme={(id) => void app.setTheme(id)}
                onAccent={(hex) => void app.setAccent(hex)}
                onMode={(mode) => void app.setLocationMode(mode)}
                onSamples={() => {
                  void app.importPhotos(sampleMemories()).then((result) => {
                    if (result.addedPhotos > 0) void playCue('reveal');
                  });
                }}
                onClear={() => {
                  void confirmAction('기록 지우기', '이 기기의 장소, 방문, 사진, 경로를 지웁니다. 서버에는 없습니다.', '지우기').then(
                    (ok) => {
                      if (ok) void app.clearMemory();
                    },
                  );
                }}
                onLogout={() => void app.logout()}
                onClose={() => setSheet(null)}
              />
            ) : null}
            </SheetMotion>
          </KeyboardAvoidingView>
        </View>
      ) : null}
    </View>
  );
}

function makeStyles(theme: ThemeTokens) {
  return StyleSheet.create({
  screen: { flex: 1, backgroundColor: theme.fog },
  top: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  word: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: theme.chrome,
    borderRadius: 999,
    paddingHorizontal: 12,
    minHeight: 44,
  },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: theme.accent },
  wordText: { color: theme.text, fontWeight: '700', fontSize: 14 },
  filters: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'center',
    backgroundColor: theme.chrome,
    borderRadius: 999,
    padding: 4,
  },
  filter: { minHeight: 36, paddingHorizontal: 14, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  filterSelected: { backgroundColor: theme.accent },
  filterText: { color: theme.textMuted, fontSize: 15, fontWeight: '700' },
  filterTextOn: { color: theme.onAccent },
  gear: {
    backgroundColor: theme.chrome,
    borderRadius: 999,
    minHeight: 44,
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gearText: { color: theme.text, fontSize: 13, fontWeight: '600' },
  bottom: { position: 'absolute', left: 0, right: 0, bottom: 0, alignItems: 'center', gap: 10 },
  hint: {
    maxWidth: 460,
    marginHorizontal: 20,
    backgroundColor: theme.chrome,
    borderRadius: 16,
    padding: 14,
  },
  hintText: { color: theme.textMuted, fontSize: 13, lineHeight: 19, textAlign: 'center' },
  legend: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: theme.chrome,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
    maxWidth: '92%',
    flexWrap: 'wrap',
    justifyContent: 'center',
  },
  legendRed: { width: 8, height: 8, borderRadius: 4, backgroundColor: theme.pinIn },
  legendBlack: { width: 8, height: 8, borderRadius: 4, backgroundColor: theme.pinOut, borderWidth: 1, borderColor: theme.pinRing },
  legendText: { color: theme.textMuted, fontSize: 13 },
  chips: { flexDirection: 'row', gap: 8, flexWrap: 'wrap', justifyContent: 'center', paddingHorizontal: 16 },
  chip: {
    backgroundColor: theme.chrome,
    borderRadius: 999,
    minHeight: 44,
    paddingHorizontal: 14,
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: theme.line,
  },
  chipText: { color: theme.text, fontSize: 14 },
  dock: {
    width: '100%',
    maxWidth: 420,
    paddingHorizontal: 36,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
  },
  sideButton: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: theme.chrome,
    borderWidth: 1,
    borderColor: theme.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sideLabel: { color: theme.text, fontSize: 13, fontWeight: '700' },
  camera: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: theme.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shutter: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 3,
    borderColor: theme.onAccent,
  },
  overlay: { ...StyleSheet.absoluteFill, justifyContent: 'flex-end' },
  scrim: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0,0,0,0.72)' },
  sheetWrap: { width: '100%', backgroundColor: theme.bgSheet },
  });
}
