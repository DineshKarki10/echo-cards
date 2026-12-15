import { describe, expect, it } from 'vitest';
import { createDeck, DEFAULT_SYMBOLS } from '../src/game/deck';
import { createRng } from '../src/game/rng';
import { initialState, transition } from '../src/game/state-machine';
import type { Card, GameState } from '../src/game/types';

function firstOf<T>(items: readonly T[]): T {
  const item = items[0];
  if (item === undefined) {
    throw new Error('Expected a non-empty list.');
  }
  return item;
}

function startedState(pairCount = 2, seed = 7): GameState {
  return transition(initialState, {
    type: 'START',
    deck: createDeck(DEFAULT_SYMBOLS, pairCount, createRng(seed)),
    seed,
  });
}

function flip(state: GameState, cardId: string): GameState {
  return transition(state, { type: 'FLIP', cardId });
}

function mateOf(state: GameState, card: Card): Card {
  return firstOf(
    state.deck.filter(
      (candidate) =>
        candidate.pairId === card.pairId && candidate.id !== card.id,
    ),
  );
}

function otherPairCard(state: GameState, card: Card): Card {
  return firstOf(state.deck.filter((candidate) => candidate.pairId !== card.pairId));
}

describe('state-machine transition', () => {
  it('START resets counters and normalizes cards face down', () => {
    const deck = createDeck(DEFAULT_SYMBOLS, 2, createRng(5)).map((card, index) =>
      index === 0 ? { ...card, faceUp: true, matched: true } : card,
    );
    const state = transition(initialState, { type: 'START', deck, seed: 5 });

    expect(state.phase).toBe('idle');
    expect(state.flippedIds).toEqual([]);
    expect(state.moves).toBe(0);
    expect(state.matches).toBe(0);
    expect(state.misses).toBe(0);
    expect(
      state.deck.every(
        (card) => card.faceUp === false && card.matched === false,
      ),
    ).toBe(true);
  });

  it('FLIP reveals the first card', () => {
    const state = startedState();
    const first = firstOf(state.deck);
    const next = flip(state, first.id);

    expect(next.phase).toBe('one-revealed');
    expect(next.flippedIds).toEqual([first.id]);
    expect(next.deck.find((card) => card.id === first.id)).toMatchObject({
      faceUp: true,
      matched: false,
    });
  });

  it('second FLIP enters resolving without counting the move yet', () => {
    const state = startedState();
    const first = firstOf(state.deck);
    const other = otherPairCard(state, first);
    const resolving = flip(flip(state, first.id), other.id);

    expect(resolving.phase).toBe('resolving');
    expect(resolving.flippedIds).toEqual([first.id, other.id]);
    expect(resolving.moves).toBe(0);
  });

  it('RESOLVE keeps a matched pair face up and matched', () => {
    const state = startedState();
    const first = firstOf(state.deck);
    const mate = mateOf(state, first);
    const resolved = transition(flip(flip(state, first.id), mate.id), {
      type: 'RESOLVE',
    });

    expect(resolved.phase).toBe('idle');
    expect(resolved.flippedIds).toEqual([]);
    expect(resolved.matches).toBe(1);
    expect(resolved.moves).toBe(1);
    expect(resolved.misses).toBe(0);
    expect(
      resolved.deck
        .filter((card) => card.pairId === first.pairId)
        .every((card) => card.faceUp && card.matched),
    ).toBe(true);
  });

  it('RESOLVE turns a mismatched pair face down', () => {
    const state = startedState();
    const first = firstOf(state.deck);
    const other = otherPairCard(state, first);
    const resolved = transition(flip(flip(state, first.id), other.id), {
      type: 'RESOLVE',
    });

    expect(resolved.phase).toBe('idle');
    expect(resolved.misses).toBe(1);
    expect(resolved.moves).toBe(1);
    expect(
      resolved.deck
        .filter((card) => card.id === first.id || card.id === other.id)
        .every((card) => card.faceUp === false && card.matched === false),
    ).toBe(true);
  });

  it('RESOLVE enters won when the final pair matches', () => {
    const state = startedState(1);
    const first = firstOf(state.deck);
    const mate = mateOf(state, first);
    const resolved = transition(flip(flip(state, first.id), mate.id), {
      type: 'RESOLVE',
    });

    expect(resolved.phase).toBe('won');
    expect(resolved.matches).toBe(1);
  });

  it('returns the same state object for invalid actions', () => {
    const base = startedState();
    const first = firstOf(base.deck);
    const mate = mateOf(base, first);
    const other = otherPairCard(base, first);

    expect(transition(base, { type: 'RESOLVE' })).toBe(base);
    expect(transition(base, { type: 'FLIP', cardId: 'missing' })).toBe(base);
    expect(transition(base, { type: 'START', deck: [first], seed: 1 })).toBe(
      base,
    );

    const one = flip(base, first.id);
    expect(transition(one, { type: 'RESOLVE' })).toBe(one);
    expect(flip(one, first.id)).toBe(one);

    const resolving = flip(one, mate.id);
    expect(flip(resolving, other.id)).toBe(resolving);

    const single = startedState(1);
    const singleFirst = firstOf(single.deck);
    const singleMate = mateOf(single, singleFirst);
    const wonState = transition(
      flip(flip(single, singleFirst.id), singleMate.id),
      { type: 'RESOLVE' },
    );
    expect(wonState.phase).toBe('won');
    expect(flip(wonState, singleFirst.id)).toBe(wonState);
    expect(transition(wonState, { type: 'RESOLVE' })).toBe(wonState);
  });

  it('START from won begins a fresh game', () => {
    const single = startedState(1);
    const first = firstOf(single.deck);
    const mate = mateOf(single, first);
    const won = transition(flip(flip(single, first.id), mate.id), {
      type: 'RESOLVE',
    });
    expect(won.phase).toBe('won');

    const fresh = transition(won, {
      type: 'START',
      deck: createDeck(DEFAULT_SYMBOLS, 2, createRng(9)),
      seed: 9,
    });
    expect(fresh.phase).toBe('idle');
    expect(fresh.deck).toHaveLength(4);
    expect(fresh.moves).toBe(0);
  });
});
