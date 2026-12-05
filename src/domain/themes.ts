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

export type ThemeId = 'olive-cream' | 'olive-burgundy' | 'navy-sand' | 'sage-terracotta' | 'charcoal';

export type ThemeTokens = Record<TokenKey, string> & { id: ThemeId; name: string };

const shared = {
  pinOut: '#1A1A1A',
  pinRing: '#F4F4F5',
  fog: '#09090B',
} as const;

export const THEMES = {
  'olive-cream': {
    id: 'olive-cream',
    name: '올리브 + 크림',
    bg: '#F4F0E6',
    bgElevated: '#E6E0D2',
    bgSheet: '#F7F4EC',
    line: '#D5CDBB',
    text: '#243024',
    textMuted: '#4E5746',
    textDim: '#5C6554',
    accent: '#3F4A2C',
    onAccent: '#F7F4EC',
    tone: '#E4E6D0',
    pinIn: '#3F4A2C',
    highlight: '#E4D5A8',
    success: '#2A5A34',
    warning: '#7A5420',
    error: '#7A403C',
    chrome: 'rgba(244,240,230,0.94)',
    ...shared,
  },
  'olive-burgundy': {
    id: 'olive-burgundy',
    name: '올리브 + 버건디',
    bg: '#F6F3EA',
    bgElevated: '#E4E7D8',
    bgSheet: '#F8F6F0',
    line: '#D4D6C6',
    text: '#2A3124',
    textMuted: '#515846',
    textDim: '#5E6654',
    accent: '#5E2438',
    onAccent: '#F8F3F4',
    tone: '#C5CEAA',
    pinIn: '#5E2438',
    highlight: '#E7D3B4',
    success: '#2A5A34',
    warning: '#7A5420',
    error: '#7A403C',
    chrome: 'rgba(246,243,234,0.94)',
    ...shared,
  },
  'navy-sand': {
    id: 'navy-sand',
    name: '네이비 + 샌드',
    bg: '#F6EFE4',
    bgElevated: '#E9DFD0',
    bgSheet: '#FBF6EE',
    line: '#D9CBB6',
    text: '#1A2744',
    textMuted: '#465066',
    textDim: '#546078',
    accent: '#1B2C52',
    onAccent: '#F6EFE4',
    tone: '#E7D3B0',
    pinIn: '#1B2C52',
    highlight: '#E6D2AE',
    success: '#1E5A40',
    warning: '#7A5420',
    error: '#7A3E44',
    chrome: 'rgba(246,239,228,0.94)',
    ...shared,
  },
  'sage-terracotta': {
    id: 'sage-terracotta',
    name: '세이지 + 테라코타',
    bg: '#F3F0E8',
    bgElevated: '#E3E8E0',
    bgSheet: '#F7F5EF',
    line: '#D2D6CC',
    text: '#243028',
    textMuted: '#526056',
    textDim: '#627066',
    accent: '#8C4A30',
    onAccent: '#FBF6F1',
    tone: '#D5DDD2',
    pinIn: '#8C4A30',
    highlight: '#E7D3B0',
    success: '#2A5A38',
    warning: '#7A5420',
    error: '#7A403C',
    chrome: 'rgba(243,240,232,0.94)',
    ...shared,
  },
  charcoal: {
    id: 'charcoal',
    name: '모노 차콜',
    bg: '#F3F3F1',
    bgElevated: '#E6E6E3',
    bgSheet: '#F7F7F5',
    line: '#D0D0CC',
    text: '#1C1C1C',
    textMuted: '#4E4E4E',
    textDim: '#5E5E5E',
    accent: '#2E2E2C',
    onAccent: '#F7F7F5',
    tone: '#D8D8D4',
    pinIn: '#2E2E2C',
    highlight: '#E2E2DC',
    success: '#1F5A38',
    warning: '#7A5420',
    error: '#7A403C',
    chrome: 'rgba(243,243,241,0.94)',
    ...shared,
  },
} satisfies Record<ThemeId, ThemeTokens>;

export const DEFAULT_THEME_ID: ThemeId = 'olive-cream';

export const THEME_LIST: ThemeTokens[] = [
  THEMES['olive-cream'],
  THEMES['olive-burgundy'],
  THEMES['navy-sand'],
  THEMES['sage-terracotta'],
  THEMES.charcoal,
];

export function themeById(id: string | null | undefined): ThemeTokens {
  if (id && id in THEMES) return THEMES[id as ThemeId];
  return THEMES[DEFAULT_THEME_ID];
}

export function themeIdFromUnknown(value: unknown): ThemeId {
  return typeof value === 'string' && value in THEMES ? (value as ThemeId) : DEFAULT_THEME_ID;
}

/** The field a stored snapshot must keep so the next launch paints this theme first. */
export function withStoredTheme<T extends { themeId?: string }>(record: T, id: ThemeId): T & { themeId: ThemeId } {
  return { ...record, themeId: id };
}
