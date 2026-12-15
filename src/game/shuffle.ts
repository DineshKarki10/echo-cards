import type { Rng } from './rng';

export function shuffle<T>(items: readonly T[], rng: Rng): T[] {
  const result = [...items];

  for (let i = result.length - 1; i > 0; i -= 1) {
    const offset = Math.max(0, Math.min(i, Math.floor(rng() * (i + 1))));
    const current = result[i] as T;
    const selected = result[offset] as T;
    result[i] = selected;
    result[offset] = current;
  }

  return result;
}
