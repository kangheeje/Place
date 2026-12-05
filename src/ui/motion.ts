export const REVEAL_MS = 720;
export const TYPE_MS = 46;

export function eased(elapsed: number, duration: number): number {
  const t = duration <= 0 ? 1 : Math.min(1, Math.max(0, elapsed / duration));
  return 1 - (1 - t) ** 3;
}

export function countAt(value: number, elapsed: number, duration = REVEAL_MS): number {
  return Math.round(value * eased(elapsed, duration));
}

export function typedCount(length: number, elapsed: number, step = TYPE_MS): number {
  if (length <= 0) return 0;
  return Math.min(length, Math.max(0, Math.floor(elapsed / step)));
}
