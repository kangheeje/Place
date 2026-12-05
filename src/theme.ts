export const theme = {
  bg: '#0E0E10',
  bgElevated: '#17171A',
  bgSheet: '#141416',
  line: '#2C2C31',
  text: '#F4F4F5',
  textMuted: '#C4C4CC',
  textDim: '#A1A1AA',
  red: '#E10600',
  redPressed: '#B10500',
  white: '#FFFFFF',
  black: '#0A0A0A',
  fog: '#09090B',
  chrome: 'rgba(14,14,16,0.92)',
  radius: 20,
} as const;

export function pressed(on: boolean) {
  return on ? { opacity: 0.72 } : null;
}
