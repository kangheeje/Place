import { describe, expect, it } from 'vitest';
import {
  ACCENT_FAMILIES,
  DEFAULT_THEME_ID,
  THEME_LIST,
  TOKEN_KEYS,
  accentChoices,
  accentFromUnknown,
  contrast,
  onAccentFor,
  resolveTheme,
  themeById,
  themeIdFromUnknown,
  withStoredTheme,
} from './themes';

const RETIRED = ['olive-cream', 'olive-burgundy', 'navy-sand', 'sage-terracotta', 'charcoal'];

describe('테마', () => {
  it('모든 테마가 같은 토큰을 가집니다', () => {
    expect(THEME_LIST).toHaveLength(6);
    for (const theme of THEME_LIST) {
      for (const key of TOKEN_KEYS) expect(theme[key].length).toBeGreaterThan(0);
      expect(theme.pinIn).toBe(theme.accent);
      expect(theme.pinOut).toBe('#1A1A1A');
    }
  });

  it('글자와 버튼은 AA 대비를 넘습니다', () => {
    for (const theme of THEME_LIST) {
      expect(contrast(theme.text, theme.bg)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(theme.textMuted, theme.bg)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(theme.text, theme.bgSheet)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(theme.accent, theme.bg)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(theme.onAccent, theme.accent)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(theme.error, theme.bg)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(theme.success, theme.bg)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(theme.warning, theme.bg)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(theme.text, theme.highlight)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('지운 테마 id는 라군으로 돌아가고, 고른 포인트 색은 남습니다', () => {
    for (const id of RETIRED) expect(themeIdFromUnknown(id)).toBe(DEFAULT_THEME_ID);
    expect(themeById('olive-cream').id).toBe('lagoon');
    expect(themeIdFromUnknown('nope')).toBe('lagoon');

    const snapshot = JSON.parse(JSON.stringify({ version: 1, ...withStoredTheme({}, 'cobalt', '#12317C') })) as {
      themeId?: string;
      accent?: string;
    };
    expect(themeIdFromUnknown(snapshot.themeId)).toBe('cobalt');
    expect(accentFromUnknown(snapshot.accent)).toBe('#12317C');
    expect(accentFromUnknown('#e10600')).toBeNull();
    expect(accentFromUnknown('#FAD7B7')).toBeNull();
  });

  it('포인트 색은 프리셋 표면 위에 AA이고, 표면은 프리셋을 따릅니다', () => {
    expect(ACCENT_FAMILIES.some((family) => family.name === '빨강')).toBe(false);
    for (const theme of THEME_LIST) {
      const choices = accentChoices(theme.bg);
      expect(choices.length).toBeGreaterThan(0);
      for (const family of choices) {
        for (const color of family.colors) {
          expect(contrast(color, theme.bg)).toBeGreaterThanOrEqual(4.5);
          expect(contrast(onAccentFor(color), color)).toBeGreaterThanOrEqual(4.5);
        }
      }
    }
    const custom = resolveTheme('lagoon', '#12317C');
    expect(custom.bg).toBe(THEME_LIST[0]?.bg);
    expect(custom.accent).toBe('#12317C');
    expect(custom.pinIn).toBe('#12317C');
    expect(resolveTheme('olive-burgundy', '#FAD7B7').accent).toBe('#09555B');
  });
});
