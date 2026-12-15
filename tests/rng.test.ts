import { describe, expect, it } from 'vitest';
import { createRng } from '../src/game/rng';

function sequence(seed: number, count: number): number[] {
  const rng = createRng(seed);
  return Array.from({ length: count }, () => rng());
}

describe('createRng', () => {
  it('produces the same sequence for the same seed', () => {
    expect(sequence(42, 5)).toEqual(sequence(42, 5));
  });

  it('produces values in [0, 1)', () => {
    const values = sequence(7, 100);
    expect(values.every((value) => value >= 0 && value < 1)).toBe(true);
  });

  it('produces different sequences for different seeds', () => {
    expect(sequence(1, 5)).not.toEqual(sequence(2, 5));
  });
});
