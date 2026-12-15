import { describe, expect, it } from 'vitest';
import { createRng } from '../src/game/rng';
import { shuffle } from '../src/game/shuffle';

describe('shuffle', () => {
  it('returns a permutation of the input', () => {
    const result = shuffle([1, 2, 3, 4, 5, 6], createRng(9));
    expect([...result].sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it('does not mutate the input', () => {
    const input = [1, 2, 3, 4, 5, 6];
    shuffle(input, createRng(9));
    expect(input).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it('is deterministic for a seeded rng and returns a new array', () => {
    const input = ['a', 'b', 'c', 'd'];
    const first = shuffle(input, createRng(3));
    const second = shuffle(input, createRng(3));
    expect(first).toEqual(second);
    expect(first).not.toBe(input);
  });
});
