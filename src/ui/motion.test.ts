import { describe, expect, it } from 'vitest';
import { countAt, eased, typedCount } from './motion';

describe('text motion', () => {
  it('eases from the start to the final value', () => {
    expect(eased(0, 720)).toBe(0);
    expect(eased(720, 720)).toBe(1);
    expect(countAt(12, 0)).toBe(0);
    expect(countAt(12, 720)).toBe(12);
  });

  it('types one step at a time and stops at the end', () => {
    expect(typedCount(8, 0)).toBe(0);
    expect(typedCount(8, 46)).toBe(1);
    expect(typedCount(8, 1000)).toBe(8);
  });
});
