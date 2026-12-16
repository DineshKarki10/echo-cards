import { describe, expect, it } from 'vitest';
import { computeAccuracy, computePlayerScore, computeScore } from '../src/game/score';

describe('score', () => {
  it('computes matches times 100 minus misses times 10', () => {
    expect(computeScore({ matches: 6, misses: 4 })).toBe(560);
  });

  it('never returns a negative score', () => {
    expect(computeScore({ matches: 1, misses: 30 })).toBe(0);
  });

  it('computes accuracy and handles zero moves', () => {
    expect(computeAccuracy({ matches: 3, moves: 4 })).toBeCloseTo(0.75);
    expect(computeAccuracy({ matches: 0, moves: 0 })).toBe(0);
  });

  it('computes a per-player score with the same rules', () => {
    expect(computePlayerScore({ matches: 4, misses: 2 })).toBe(380);
    expect(computePlayerScore({ matches: 0, misses: 5 })).toBe(0);
  });
});
