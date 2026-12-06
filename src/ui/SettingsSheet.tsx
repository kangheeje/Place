import { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { THEME_LIST, accentChoices, type ThemeId, type ThemeTokens } from '../domain/themes';
import type { LocationMode, User } from '../domain/types';
import { useTheme } from './useTheme';

type Props = {
  user: User;
  mode: LocationMode;
  background: 'unknown' | 'granted' | 'denied';
  onMode: (mode: LocationMode) => void;
  themeId: ThemeId;
  accent: string | null;
  onTheme: (id: ThemeId) => void;
  onAccent: (accent: string | null) => void;
  onSamples: () => void;
  onClear: () => void;
  onLogout: () => void;
  onClose: () => void;
};

export function SettingsSheet(props: Props) {
  const theme = useTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const alwaysNote =
    props.background === 'granted'
      ? '앱을 닫아도 약 50미터, 1분 간격으로 경로를 기록합니다.'
      : '이 환경에서는 앱이 열려 있는 동안만 경로를 기록합니다. Expo Go는 백그라운드 위치를 지원하지 않고, 개발 빌드에서 항상 허용이 동작합니다.';

  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.sheet}>
      <View style={styles.handle} />
      <View style={styles.header}>
        <Text style={styles.title}>설정</Text>
        <Pressable accessibilityRole="button" onPress={props.onClose} hitSlop={8}>
          <Text style={styles.close}>닫기</Text>
        </Pressable>
      </View>
      <Text style={styles.account}>{props.user.displayName} · {providerLabel(props.user.provider)}</Text>
      <Text style={styles.private}>1단계의 기록은 이 기기에만 있고, 계정별로 나뉩니다.</Text>

      <Text style={styles.section}>테마 / 컬러</Text>
      <View style={styles.themes}>
        {THEME_LIST.map((item) => {
          const selected = item.id === props.themeId;
          return (
            <Pressable
              key={item.id}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              onPress={() => props.onTheme(item.id)}
              style={[styles.card, selected && styles.cardOn]}
            >
              <View style={styles.swatches}>
                <View style={[styles.swatch, { backgroundColor: item.tone }]} />
                <View style={[styles.swatch, { backgroundColor: item.accent }]} />
              </View>
              <Text style={styles.cardName}>{item.name}</Text>
            </Pressable>
          );
        })}
      </View>

      <Text style={styles.section}>포인트 컬러 직접 고르기</Text>
      <Text style={styles.private}>고른 색이 핀과 버튼을 바꿉니다. 배경은 위 테마를 그대로 둡니다.</Text>
      {accentChoices(theme.bg).map((family) => (
        <View key={family.id} style={styles.family}>
          <Text style={styles.familyName}>{family.name}</Text>
          <View style={styles.grid}>
            {family.colors.map((color) => {
              const selected = props.accent === color;
              return (
                <Pressable
                  key={color}
                  accessibilityRole="button"
                  accessibilityLabel={`${family.name} ${color}`}
                  accessibilityState={{ selected }}
                  onPress={() => props.onAccent(selected ? null : color)}
                  style={[styles.dot, { backgroundColor: color }, selected && styles.dotOn]}
                />
              );
            })}
          </View>
        </View>
      ))}
      {props.accent ? (
        <Pressable accessibilityRole="button" onPress={() => props.onAccent(null)} style={styles.row}>
          <Text style={styles.rowLabel}>프리셋 색으로</Text>
        </Pressable>
      ) : null}

      <Text style={styles.section}>위치와 안개</Text>
      <Mode
        styles={styles}
        title="항상"
        body={`이동 경로를 따라 안개를 걷습니다. ${alwaysNote}`}
        selected={props.mode === 'always'}
        onPress={() => props.onMode('always')}
      />
      <Mode
        styles={styles}
        title="사용하는 동안만"
        body="사진을 찍거나 핀을 남길 때만 안개가 걷힙니다. 지도만 보고 있으면 안개는 그대로입니다."
        selected={props.mode === 'while_using'}
        onPress={() => props.onMode('while_using')}
      />

      <Pressable accessibilityRole="button" onPress={props.onSamples} style={styles.row}>
        <Text style={styles.rowLabel}>체험용 예시 불러오기</Text>
      </Pressable>
      <Pressable accessibilityRole="button" onPress={props.onClear} style={styles.row}>
        <Text style={styles.danger}>내 기록 지우기</Text>
      </Pressable>
      <Pressable accessibilityRole="button" onPress={props.onLogout} style={styles.row}>
        <Text style={styles.rowLabel}>로그아웃</Text>
      </Pressable>
    </ScrollView>
  );
}

function Mode({
  styles,
  title,
  body,
  selected,
  onPress,
}: {
  styles: ReturnType<typeof makeStyles>;
  title: string;
  body: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={[styles.mode, selected && styles.modeOn]}>
      <Text style={styles.modeTitle}>{title}</Text>
      <Text style={styles.modeBody}>{body}</Text>
    </Pressable>
  );
}

function providerLabel(provider: string): string {
  if (provider === 'kakao') return '카카오';
  if (provider === 'naver') return '네이버';
  if (provider === 'apple') return 'Apple';
  if (provider === 'google') return 'Google';
  return '개발용';
}

function makeStyles(theme: ThemeTokens) {
  return StyleSheet.create({
  scroll: { maxHeight: 680, width: '100%', maxWidth: 520, alignSelf: 'center' },
  sheet: {
    backgroundColor: theme.bgSheet,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    borderColor: theme.line,
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 28,
    gap: 10,
    width: '100%',
  },
  handle: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: theme.line, marginBottom: 6 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { color: theme.text, fontSize: 20, fontWeight: '700' },
  close: { color: theme.textMuted, fontSize: 15 },
  account: { color: theme.text, fontSize: 15, fontWeight: '600' },
  private: { color: theme.textDim, fontSize: 13, lineHeight: 19 },
  section: { color: theme.textMuted, fontSize: 13, marginTop: 6 },
  mode: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: theme.line,
    padding: 14,
    gap: 6,
    backgroundColor: theme.bg,
  },
  modeOn: { borderColor: theme.accent },
  themes: { gap: 8 },
  card: {
    minHeight: 52,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: theme.line,
    backgroundColor: theme.bg,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  cardOn: { borderColor: theme.accent, borderWidth: 2 },
  swatches: { flexDirection: 'row', gap: 6 },
  swatch: { width: 22, height: 22, borderRadius: 11, borderWidth: 1, borderColor: theme.line },
  cardName: { color: theme.text, fontSize: 15, fontWeight: '600' },
  family: { gap: 8 },
  familyName: { color: theme.textMuted, fontSize: 12, fontWeight: '700' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  dot: { width: 44, height: 44, borderRadius: 22, borderWidth: 1, borderColor: theme.line },
  dotOn: { borderColor: theme.text, borderWidth: 3 },
  modeTitle: { color: theme.text, fontSize: 16, fontWeight: '700' },
  modeBody: { color: theme.textMuted, fontSize: 13, lineHeight: 19 },
  row: { minHeight: 44, justifyContent: 'center' },
  rowLabel: { color: theme.text, fontSize: 15 },
  danger: { color: theme.error, fontSize: 15, fontWeight: '600' },
  });
}
