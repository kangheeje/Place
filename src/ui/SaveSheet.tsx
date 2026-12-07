import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
} from 'expo-audio';
import { useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Image } from 'expo-image';
import type { ThemeTokens } from '../domain/themes';
import type { Rating } from '../domain/types';
import { pressed } from '../theme';
import { useTheme } from './useTheme';
import { formatCoord } from './format';
import { VoiceNote } from './VoiceNote';

const RATINGS: { id: Rating; label: string }[] = [
  { id: 'in', label: '인' },
  { id: 'out', label: '아웃' },
  { id: 'unrated', label: '평가 안 함' },
];

type Props = {
  title: string;
  latitude: number;
  longitude: number;
  photoUri: string | null;
  stamped: boolean;
  note: string | null;
  busy: boolean;
  initialRating?: Rating;
  onAddPhoto: () => void;
  onClose: () => void;
  onSubmit: (input: { rating: Rating; textMemo: string; voiceMemoUri: string | null }) => void;
};

export function SaveSheet(props: Props) {
  const theme = useTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const recorderState = useAudioRecorderState(recorder);
  const [rating, setRating] = useState<Rating>(props.initialRating ?? 'unrated');
  const [textMemo, setTextMemo] = useState('');
  const [voiceUri, setVoiceUri] = useState<string | null>(null);

  const toggleRecord = async () => {
    try {
      if (recorderState.isRecording) {
        await recorder.stop();
        setVoiceUri(recorder.uri);
        return;
      }
      const permission = await requestRecordingPermissionsAsync();
      if (!permission.granted) {
        Alert.alert('마이크', '음성 메모를 남기려면 마이크 권한이 필요합니다.');
        return;
      }
      await setAudioModeAsync({ playsInSilentMode: true, allowsRecording: true });
      await recorder.prepareToRecordAsync();
      recorder.record();
    } catch {
      Alert.alert('음성 메모', '이 환경에서는 녹음을 시작하지 못했습니다.');
    }
  };

  return (
    <View style={styles.sheet}>
      <View style={styles.handle} />
      <View style={styles.header}>
        <Text style={styles.title}>{props.title}</Text>
        <Pressable accessibilityRole="button" onPress={props.onClose} hitSlop={8} style={({ pressed: down }) => pressed(down)}>
          <Text style={styles.close}>닫기</Text>
        </Pressable>
      </View>
      <Text style={styles.coord}>{formatCoord(props.latitude, props.longitude)}</Text>
      {props.note ? <Text style={styles.note}>{props.note}</Text> : null}
      {props.stamped ? <Text style={styles.note}>카메라를 열 수 없어 위치 스탬프 사진으로 남깁니다.</Text> : null}

      {props.photoUri ? (
        <Image source={{ uri: props.photoUri }} style={styles.photo} contentFit="cover" />
      ) : (
        <Pressable accessibilityRole="button" onPress={props.onAddPhoto} style={({ pressed: down }) => [styles.addPhoto, pressed(down)]}>
          <Text style={styles.addPhotoLabel}>사진 추가</Text>
        </Pressable>
      )}

      <Text style={styles.label}>이 장소</Text>
      <View style={styles.ratings}>
        {RATINGS.map((item) => {
          const selected = rating === item.id;
          return (
            <Pressable
              key={item.id}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              onPress={() => setRating(item.id)}
              style={({ pressed: down }) => [
                styles.rating,
                selected && item.id === 'in' && styles.ratingIn,
                selected && item.id !== 'in' && styles.ratingOn,
                pressed(down),
              ]}
            >
              <Text style={[styles.ratingText, selected && (item.id === 'in' ? styles.ratingTextOn : styles.ratingTextSelected)]}>{item.label}</Text>
            </Pressable>
          );
        })}
      </View>

      <Text style={styles.label}>텍스트 메모</Text>
      <TextInput
        value={textMemo}
        onChangeText={setTextMemo}
        placeholder="이 자리에 대해 짧게 남기기"
        placeholderTextColor={theme.textDim}
        style={styles.input}
        multiline
        maxLength={500}
      />

      <View style={styles.voiceRow}>
        <Pressable accessibilityRole="button" onPress={() => void toggleRecord()} style={({ pressed: down }) => [styles.record, pressed(down)]}>
          <Text style={styles.recordLabel}>{recorderState.isRecording ? '녹음 멈추기' : '음성 메모'}</Text>
        </Pressable>
        {voiceUri && !recorderState.isRecording ? <VoiceNote uri={voiceUri} label="들어보기" /> : null}
        {voiceUri ? (
          <Pressable accessibilityRole="button" onPress={() => setVoiceUri(null)}>
            <Text style={styles.erase}>지우기</Text>
          </Pressable>
        ) : null}
      </View>

      <Pressable
        accessibilityRole="button"
        disabled={props.busy || recorderState.isRecording}
        onPress={() => props.onSubmit({ rating, textMemo, voiceMemoUri: voiceUri })}
        style={({ pressed: down }) => [styles.save, (props.busy || recorderState.isRecording) && styles.disabled, pressed(down)]}
      >
        {props.busy ? <ActivityIndicator color={theme.onAccent} /> : <Text style={styles.saveLabel}>저장하기</Text>}
      </Pressable>
    </View>
  );
}

function makeStyles(theme: ThemeTokens) {
  return StyleSheet.create({
  sheet: {
    backgroundColor: theme.bgSheet,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    borderColor: theme.line,
    paddingHorizontal: 20,
    paddingBottom: 28,
    paddingTop: 10,
    gap: 10,
    width: '100%',
    maxWidth: 520,
    alignSelf: 'center',
  },
  handle: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: theme.line, marginBottom: 6 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { color: theme.text, fontSize: 20, fontWeight: '700' },
  close: { color: theme.textMuted, fontSize: 15 },
  coord: { color: theme.textDim, fontSize: 13 },
  note: { color: theme.textMuted, fontSize: 13, lineHeight: 19 },
  photo: {
    width: '100%',
    height: 168,
    borderRadius: 16,
    backgroundColor: theme.bg,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
  },
  addPhoto: {
    height: 52,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: theme.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addPhotoLabel: { color: theme.text, fontSize: 15 },
  label: { color: theme.textMuted, fontSize: 13, marginTop: 4 },
  ratings: { flexDirection: 'row', gap: 8 },
  rating: {
    flex: 1,
    minHeight: 48,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: theme.line,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.bg,
  },
  ratingIn: { backgroundColor: theme.accent, borderColor: theme.accent },
  ratingOn: { borderColor: theme.text, backgroundColor: theme.bgElevated },
  ratingText: { color: theme.textMuted, fontSize: 15, fontWeight: '700' },
  ratingTextOn: { color: theme.onAccent },
  ratingTextSelected: { color: theme.text },
  input: {
    minHeight: 78,
    borderRadius: 14,
    padding: 12,
    color: theme.text,
    fontSize: 16,
    lineHeight: 22,
    backgroundColor: theme.bg,
    borderWidth: 1,
    borderColor: theme.line,
    textAlignVertical: 'top',
  },
  voiceRow: { flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' },
  record: {
    minHeight: 48,
    paddingHorizontal: 14,
    borderRadius: 999,
    backgroundColor: theme.bgElevated,
    borderWidth: 1,
    borderColor: theme.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  recordLabel: { color: theme.text, fontSize: 14, fontWeight: '600' },
  erase: { color: theme.textDim, fontSize: 13 },
  save: {
    marginTop: 6,
    minHeight: 52,
    borderRadius: 14,
    backgroundColor: theme.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveLabel: { color: theme.onAccent, fontSize: 16, fontWeight: '700' },
  disabled: { opacity: 0.55 },
  });
}
