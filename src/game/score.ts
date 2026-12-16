import type { GameState, PlayerState } from './types';

export function computeScore(
  state: Readonly<Pick<GameState, 'matches' | 'misses'>>,
): number {
  return Math.max(0, state.matches * 100 - state.misses * 10);
}

export function computeAccuracy(
  state: Readonly<Pick<GameState, 'matches' | 'moves'>>,
): number {
  if (state.moves === 0) {
    return 0;
  }
  return state.matches / state.moves;
}

export function computePlayerScore(
  player: Readonly<Pick<PlayerState, 'matches' | 'misses'>>,
): number {
  return Math.max(0, player.matches * 100 - player.misses * 10);
}
