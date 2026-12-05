import { describe, expect, it } from 'vitest';
import { DEFAULT_THEME_ID, THEME_LIST, TOKEN_KEYS, themeById, themeIdFromUnknown, withStoredTheme } from './themes';

function luminance(hex: string): number {
  const n = hex.slice(1);
  const channels = [0, 2, 4].map((index) => {
    const channel = parseInt(n.slice(index, index + 2), 16) / 255;
    return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * channels[0]! + 0.7152 * channels[1]! + 0.0722 * channels[2]!;
}

function contrast(a: string, b: string): number {
  const left = luminance(a);
  const right = luminance(b);
  const [hi, lo] = left > right ? [left, right] : [right, left];
  return (hi + 0.05) / (lo + 0.05);
}

describe('테마', () => {
  it('모든 테마가 같은 토큰을 가집니다', () => {
    for (const theme of THEME_LIST) {
      for (const key of TOKEN_KEYS) {
        expect(theme[key].length).toBeGreaterThan(0);
      }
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

  it('저장한 테마 id는 그대로 돌아오고, 없는 값은 올리브 크림입니다', () => {
    const snapshot = JSON.parse(JSON.stringify({ version: 1, ...withStoredTheme({}, 'navy-sand') })) as { themeId?: string };
    expect(themeIdFromUnknown(snapshot.themeId)).toBe('navy-sand');
    expect(themeById(snapshot.themeId).name).toBe('네이비 + 샌드');

    const older = JSON.parse('{"version":1}') as { themeId?: string };
    expect(themeIdFromUnknown(older.themeId)).toBe(DEFAULT_THEME_ID);
    expect(themeIdFromUnknown('nope')).toBe(DEFAULT_THEME_ID);
    expect(themeById(null).id).toBe('olive-cream');
  });
});
