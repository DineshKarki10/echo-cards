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

function startedVersus(
  pairCount = 2,
  seed = 7,
  starter: 0 | 1 = 0,
): GameState {
  return transition(initialState, {
    type: 'START',
    deck: createDeck(DEFAULT_SYMBOLS, pairCount, createRng(seed)),
    seed,
    mode: 'versus',
    starter,
  });
}

function playPair(state: GameState, firstId: string, secondId: string): GameState {
  return transition(flip(flip(state, firstId), secondId), { type: 'RESOLVE' });
}

describe('state-machine versus mode', () => {
  it('START sets up two players and honours the starter', () => {
    const state = startedVersus(2, 7, 1);

    expect(state.mode).toBe('versus');
    expect(state.players.map((player) => player.name)).toEqual([
      'Player 1',
      'Player 2',
    ]);
    expect(state.currentPlayer).toBe(1);
    expect(state.winner).toBeNull();
    expect(state.players.every((player) => player.matches === 0 && player.misses === 0)).toBe(true);
  });

  it('solo START creates one player and defaults starter to player 1', () => {
    const state = startedState();

    expect(state.mode).toBe('solo');
    expect(state.players).toHaveLength(1);
    expect(state.currentPlayer).toBe(0);
  });

  it('a match credits the current player and keeps their turn', () => {
    const state = startedVersus(2);
    const after = playPair(state, 'pair-0-a', 'pair-0-b');

    expect(after.phase).toBe('idle');
    expect(after.currentPlayer).toBe(0);
    expect(after.players[0]?.matches).toBe(1);
    expect(after.players[1]?.matches).toBe(0);
    expect(after.winner).toBeNull();
  });

  it('a miss is charged to the current player and passes the turn', () => {
    const state = startedVersus(2);
    const after = playPair(state, 'pair-0-a', 'pair-1-a');

    expect(after.phase).toBe('idle');
    expect(after.currentPlayer).toBe(1);
    expect(after.players[0]?.misses).toBe(1);
    expect(after.players[1]?.misses).toBe(0);
    expect(after.moves).toBe(1);
    expect(after.misses).toBe(1);
  });

  it('credits each player and declares the higher pair count the winner', () => {
    let state = startedVersus(2);
    state = playPair(state, 'pair-0-a', 'pair-1-a');
    expect(state.currentPlayer).toBe(1);

    state = playPair(state, 'pair-0-a', 'pair-0-b');
    expect(state.currentPlayer).toBe(1);
    expect(state.players[1]?.matches).toBe(1);

    state = playPair(state, 'pair-1-a', 'pair-1-b');
    expect(state.phase).toBe('won');
    expect(state.winner).toBe(1);
    expect(state.players[0]?.matches).toBe(0);
    expect(state.players[1]?.matches).toBe(2);
  });

  it('declares a tie when both players find the same number of pairs', () => {
    let state = startedVersus(4);

    state = playPair(state, 'pair-0-a', 'pair-0-b');
    state = playPair(state, 'pair-1-a', 'pair-1-b');
    state = playPair(state, 'pair-2-a', 'pair-3-a');
    expect(state.currentPlayer).toBe(1);

    state = playPair(state, 'pair-2-a', 'pair-2-b');
    state = playPair(state, 'pair-3-a', 'pair-3-b');

    expect(state.phase).toBe('won');
    expect(state.players[0]?.matches).toBe(2);
    expect(state.players[1]?.matches).toBe(2);
    expect(state.winner).toBe('tie');
  });

  it('a fresh START clears players, turn, and winner', () => {
    let state = startedVersus(2);
    state = playPair(state, 'pair-0-a', 'pair-0-b');
    state = playPair(state, 'pair-1-a', 'pair-1-b');
    expect(state.winner).toBe(0);

    const fresh = startedVersus(2, 11, 1);

    expect(fresh.phase).toBe('idle');
    expect(fresh.currentPlayer).toBe(1);
    expect(fresh.winner).toBeNull();
    expect(fresh.players.every((player) => player.matches === 0 && player.misses === 0)).toBe(true);
  });
});
