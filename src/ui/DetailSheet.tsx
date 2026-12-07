import { Image } from 'expo-image';
import { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { ThemeTokens } from '../domain/themes';
import type { Photo, Place, Visit } from '../domain/types';
import { useTheme } from './useTheme';
import { formatCoord, formatWhen, ratingLabel, sourceLabel } from './format';
import { BlurReveal, Count } from './textMotion';
import { VoiceNote } from './VoiceNote';

type Props = {
  place: Place;
  visits: Visit[];
  photos: Photo[];
  media: Record<string, string>;
  onClose: () => void;
  onRevisit: () => void;
};

export function DetailSheet(props: Props) {
  const theme = useTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const title = props.place.label ?? formatCoord(props.place.latitude, props.place.longitude);
  const latestMemo = props.visits.find((visit) => visit.textMemo)?.textMemo ?? null;
  return (
    <View style={styles.sheet}>
      <View style={styles.handle} />
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.kicker, props.place.rating === 'in' && styles.kickerIn]}>
            {ratingLabel(props.place.rating)} · 방문 <Count value={props.visits.length} />번
          </Text>
          <Text style={styles.title} numberOfLines={2}>{title}</Text>
        </View>
        <Pressable accessibilityRole="button" onPress={props.onClose} hitSlop={8}>
          <Text style={styles.close}>닫기</Text>
        </Pressable>
      </View>
      {latestMemo ? <BlurReveal style={styles.leadMemo}>{latestMemo}</BlurReveal> : null}
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
        {props.photos.length === 0 ? (
          <Text style={styles.empty}>사진 없는 장소입니다.</Text>
        ) : (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.photos}>
            {props.photos.map((photo) => {
              const uri = props.media[photo.id] || photo.uri;
              return uri ? (
                <Image key={photo.id} source={{ uri }} style={styles.photo} contentFit="cover" />
              ) : (
                <View key={photo.id} style={styles.photoMissing}>
                  <Text style={styles.empty}>사진을 열 수 없습니다</Text>
                </View>
              );
            })}
          </ScrollView>
        )}
        <Text style={styles.section}>방문 기록</Text>
        {props.visits.map((visit) => (
          <View key={visit.id} style={styles.visit}>
            <BlurReveal style={styles.visitMeta}>
              {formatWhen(visit.visitedAt)} · {visit.explicitRating ? ratingLabel(visit.explicitRating) : '평가 유지'} · {sourceLabel(visit.source)}
            </BlurReveal>
            {visit.textMemo ? <BlurReveal style={styles.memo}>{visit.textMemo}</BlurReveal> : null}
            {visit.voiceMemoUri ? (
              <VoiceNote uri={props.media[visit.id] || visit.voiceMemoUri} label="음성 메모 재생" />
            ) : null}
          </View>
        ))}
      </ScrollView>
      <Pressable accessibilityRole="button" onPress={props.onRevisit} style={styles.revisit}>
        <Text style={styles.revisitLabel}>다시 기록</Text>
      </Pressable>
    </View>
  );
}

function makeStyles(theme: ThemeTokens) {
  return StyleSheet.create({
  sheet: {
    maxHeight: '86%',
    backgroundColor: theme.bgSheet,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    borderColor: theme.line,
    paddingTop: 10,
    paddingBottom: 20,
    overflow: 'hidden',
    width: '100%',
    maxWidth: 520,
    alignSelf: 'center',
  },
  handle: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: theme.line, marginBottom: 8 },
  header: { flexDirection: 'row', gap: 12, paddingHorizontal: 20, alignItems: 'flex-start' },
  kicker: { color: theme.textMuted, fontSize: 13, fontWeight: '700' },
  kickerIn: { color: theme.accent },
  title: { color: theme.text, fontSize: 20, fontWeight: '700', marginTop: 2 },
  close: { color: theme.textMuted, fontSize: 15, paddingTop: 2 },
  leadMemo: { color: theme.text, fontSize: 16, lineHeight: 23, paddingHorizontal: 20, paddingTop: 12 },
  scroll: { height: 250 },
  content: { paddingHorizontal: 20, paddingTop: 14, gap: 12, paddingBottom: 8 },
  photos: { gap: 8 },
  photo: {
    width: 148,
    height: 176,
    borderRadius: 16,
    backgroundColor: theme.bg,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
  },
  photoMissing: {
    width: 140,
    height: 160,
    borderRadius: 16,
    backgroundColor: theme.bg,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 12,
  },
  empty: { color: theme.textMuted, fontSize: 14 },
  section: { color: theme.text, fontSize: 15, fontWeight: '700', marginTop: 4 },
  visit: { gap: 6, paddingVertical: 8, borderTopWidth: 1, borderTopColor: theme.line },
  visitMeta: { color: theme.textDim, fontSize: 13, lineHeight: 18 },
  memo: { color: theme.text, fontSize: 15, lineHeight: 22 },
  revisit: {
    marginHorizontal: 20,
    marginTop: 8,
    minHeight: 52,
    borderRadius: 14,
    backgroundColor: theme.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  revisitLabel: { color: theme.onAccent, fontSize: 16, fontWeight: '700' },
  });
}
