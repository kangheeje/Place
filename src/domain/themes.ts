export const TOKEN_KEYS = [
  'bg',
  'bgElevated',
  'bgSheet',
  'line',
  'text',
  'textMuted',
  'textDim',
  'accent',
  'onAccent',
  'tone',
  'pinIn',
  'pinOut',
  'pinRing',
  'highlight',
  'success',
  'warning',
  'error',
  'chrome',
  'fog',
] as const;

export type TokenKey = (typeof TOKEN_KEYS)[number];

export type ThemeId = 'lagoon' | 'cobalt' | 'espresso' | 'plum' | 'charcoal-mustard' | 'mulberry';

export type ThemeTokens = Record<TokenKey, string> & { id: ThemeId; name: string };

const shared = {
  pinOut: '#1A1A1A',
  pinRing: '#F4F4F5',
  fog: '#09090B',
  success: '#1C4A38',
  warning: '#814A08',
  error: '#7A403C',
} as const;

export const THEMES = {
  lagoon: {
    id: 'lagoon',
    name: '라군 틸 + 아이보리',
    bg: '#F7EADA',
    bgElevated: '#EEDFCB',
    bgSheet: '#FBF6EE',
    line: '#E2CDB4',
    text: '#102E32',
    textMuted: '#3D524C',
    textDim: '#4A5E58',
    accent: '#09555B',
    onAccent: '#F7EADA',
    tone: '#C0D5C8',
    pinIn: '#09555B',
    highlight: '#E0C4A0',
    chrome: 'rgba(247,234,218,0.94)',
    ...shared,
  },
  cobalt: {
    id: 'cobalt',
    name: '코발트 + 바닐라',
    bg: '#FCF0DF',
    bgElevated: '#F3E4CC',
    bgSheet: '#FFF8EE',
    line: '#E6D3B4',
    text: '#0E2458',
    textMuted: '#3A4658',
    textDim: '#4A5568',
    accent: '#12317C',
    onAccent: '#FCF0DF',
    tone: '#CAD8E5',
    pinIn: '#12317C',
    highlight: '#E6D0A4',
    chrome: 'rgba(252,240,223,0.94)',
    ...shared,
  },
  espresso: {
    id: 'espresso',
    name: '에스프레소 + 카멜',
    bg: '#F7EADA',
    bgElevated: '#EEDFCB',
    bgSheet: '#FBF6EE',
    line: '#E2CDB4',
    text: '#3D1809',
    textMuted: '#5C4034',
    textDim: '#6A4C3C',
    accent: '#90572F',
    onAccent: '#FBF6EF',
    tone: '#3D1809',
    pinIn: '#90572F',
    highlight: '#E0C4A0',
    chrome: 'rgba(247,234,218,0.94)',
    ...shared,
  },
  plum: {
    id: 'plum',
    name: '플럼 + 라벤더',
    bg: '#EEE1ED',
    bgElevated: '#E3D3E3',
    bgSheet: '#F7F0F6',
    line: '#D4C0D4',
    text: '#2E1334',
    textMuted: '#4E4050',
    textDim: '#5C4C5E',
    accent: '#4E244A',
    onAccent: '#F8F2F7',
    tone: '#CAB0D0',
    pinIn: '#4E244A',
    highlight: '#D8C0C4',
    chrome: 'rgba(238,225,237,0.94)',
    ...shared,
  },
  'charcoal-mustard': {
    id: 'charcoal-mustard',
    name: '차콜 + 머스터드',
    bg: '#F4F0EC',
    bgElevated: '#E7E1DA',
    bgSheet: '#F8F5F2',
    line: '#D5CFC8',
    text: '#282629',
    textMuted: '#4A4446',
    textDim: '#5A5456',
    accent: '#99620A',
    onAccent: '#FBF6EF',
    tone: '#282629',
    pinIn: '#99620A',
    highlight: '#DDD0C0',
    chrome: 'rgba(244,240,236,0.94)',
    ...shared,
  },
  mulberry: {
    id: 'mulberry',
    name: '멀베리 + 블러시',
    bg: '#FCEEEB',
    bgElevated: '#F4DDD8',
    bgSheet: '#FFF6F4',
    line: '#E8D0CC',
    text: '#3A121C',
    textMuted: '#5A4044',
    textDim: '#6A5054',
    accent: '#790632',
    onAccent: '#FCEEEB',
    tone: '#E79DA7',
    pinIn: '#790632',
    highlight: '#E8C8C4',
    chrome: 'rgba(252,238,235,0.94)',
    ...shared,
  },
} satisfies Record<ThemeId, ThemeTokens>;

export const DEFAULT_THEME_ID: ThemeId = 'lagoon';

export const THEME_LIST: ThemeTokens[] = [
  THEMES.lagoon,
  THEMES.cobalt,
  THEMES.espresso,
  THEMES.plum,
  THEMES['charcoal-mustard'],
  THEMES.mulberry,
];

export type AccentFamily = { id: string; name: string; colors: readonly string[] };

/** Chart steps, light to dark. Red is omitted on purpose. */
export const ACCENT_FAMILIES: readonly AccentFamily[] = [
  { id: 'blue', name: '파랑', colors: ['#E6E8E7', '#CAD8E5', '#799ABA', '#245386', '#264585', '#12317C', '#0B215B', '#112460', '#0D132A', '#0E121F'] },
  { id: 'teal', name: '틸', colors: ['#E3E8E2', '#C0D5C8', '#67998B', '#27867C', '#09555B', '#002E2F', '#01181F'] },
  { id: 'orange', name: '주황', colors: ['#FAD7B7', '#F8A771', '#D86630', '#CC3A0D', '#B34D0A', '#982606', '#7A1D07'] },
  { id: 'brown', name: '갈색', colors: ['#F7EADA', '#CFB397', '#A37D5A', '#90572F', '#6C3411', '#4C220B', '#1F0F06'] },
  { id: 'pink', name: '분홍', colors: ['#FCEEEB', '#FFD5D7', '#E79DA7', '#CE5E7A', '#B7144C', '#A2093B', '#790632'] },
  { id: 'purple', name: '보라', colors: ['#EEE1ED', '#CAB0D0', '#7F5F8A', '#633D6C', '#4E244A', '#2E1334'] },
  { id: 'yellow', name: '노랑', colors: ['#FCF0DF', '#EFDAA4', '#D2AE52', '#E1B539', '#D29A0F', '#B47608', '#814A08'] },
  { id: 'gray', name: '회색', colors: ['#F4F0EC', '#CAC4BF', '#8D8381', '#746C6B', '#413E41', '#282629', '#0E0E0E'] },
];

const PAPER = '#FBF6F1';
const INK = '#1A120E';

export function contrast(a: string, b: string): number {
  const left = luminance(a);
  const right = luminance(b);
  const [hi, lo] = left > right ? [left, right] : [right, left];
  return (hi + 0.05) / (lo + 0.05);
}

function luminance(hex: string): number {
  const n = hex.slice(1);
  const channels = [0, 2, 4].map((index) => {
    const channel = parseInt(n.slice(index, index + 2), 16) / 255;
    return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * channels[0]! + 0.7152 * channels[1]! + 0.0722 * channels[2]!;
}

export function onAccentFor(accent: string): string {
  return contrast(PAPER, accent) >= 4.5 ? PAPER : INK;
}

export function usableAccent(accent: string, background: string): boolean {
  if (contrast(accent, background) < 4.5) return false;
  const ink = onAccentFor(accent);
  return contrast(ink, accent) >= 4.5;
}

const ALLOWED_ACCENTS = new Set(
  ACCENT_FAMILIES.flatMap((family) => family.colors).filter((color) =>
    THEME_LIST.some((theme) => usableAccent(color, theme.bg)),
  ),
);

export function accentChoices(background: string): AccentFamily[] {
  return ACCENT_FAMILIES.map((family) => ({
    ...family,
    colors: family.colors.filter((color) => usableAccent(color, background)),
  })).filter((family) => family.colors.length > 0);
}

export function themeById(id: string | null | undefined): ThemeTokens {
  if (id && id in THEMES) return THEMES[id as ThemeId];
  return THEMES[DEFAULT_THEME_ID];
}

export function themeIdFromUnknown(value: unknown): ThemeId {
  return typeof value === 'string' && value in THEMES ? (value as ThemeId) : DEFAULT_THEME_ID;
}

export function accentFromUnknown(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const hex = value.trim().toUpperCase();
  return ALLOWED_ACCENTS.has(hex) ? hex : null;
}

export function resolveTheme(id: string | null | undefined, accent: unknown): ThemeTokens {
  const base = themeById(themeIdFromUnknown(id));
  const hex = accentFromUnknown(accent);
  if (!hex || !usableAccent(hex, base.bg)) return base;
  return { ...base, accent: hex, pinIn: hex, onAccent: onAccentFor(hex) };
}

export function withStoredTheme<T extends { themeId?: string; accent?: string | null }>(
  record: T,
  id: ThemeId,
  accent: string | null = null,
): T & { themeId: ThemeId; accent: string | null } {
  return { ...record, themeId: id, accent };
}
