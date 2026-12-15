import type { Action, Card, GameState } from './types';

export const initialState: GameState = {
  phase: 'idle',
  deck: [],
  flippedIds: [],
  seed: 0,
  moves: 0,
  matches: 0,
  misses: 0,
};

function isValidDeck(deck: readonly Card[]): boolean {
  if (deck.length < 2 || deck.length % 2 === 1) {
    return false;
  }

  const ids = new Set<string>();
  const pairCounts = new Map<string, number>();

  for (const card of deck) {
    if (
      card.id.length === 0 ||
      card.pairId.length === 0 ||
      card.symbol.length === 0 ||
      card.label.length === 0 ||
      ids.has(card.id)
    ) {
      return false;
    }
    ids.add(card.id);
    pairCounts.set(card.pairId, (pairCounts.get(card.pairId) ?? 0) + 1);
  }

  return [...pairCounts.values()].every((count) => count === 2);
}

function findCard(deck: readonly Card[], cardId: string): Card | undefined {
  return deck.find((card) => card.id === cardId);
}

export function transition(state: GameState, action: Action): GameState {
  switch (action.type) {
    case 'START': {
      if (!isValidDeck(action.deck)) {
        return state;
      }
      return {
        phase: 'idle',
        deck: action.deck.map((card) => ({
          ...card,
          faceUp: false,
          matched: false,
        })),
        flippedIds: [],
        seed: action.seed,
        moves: 0,
        matches: 0,
        misses: 0,
      };
    }
    case 'FLIP': {
      if (state.phase !== 'idle' && state.phase !== 'one-revealed') {
        return state;
      }

      const card = findCard(state.deck, action.cardId);
      if (
        card === undefined ||
        card.faceUp ||
        card.matched ||
        state.flippedIds.includes(card.id)
      ) {
        return state;
      }

      const deck = state.deck.map((candidate) =>
        candidate.id === card.id ? { ...candidate, faceUp: true } : candidate,
      );

      if (state.phase === 'idle') {
        return {
          ...state,
          phase: 'one-revealed',
          deck,
          flippedIds: [card.id],
        };
      }

      const firstId = state.flippedIds[0];
      if (
        state.flippedIds.length !== 1 ||
        firstId === undefined ||
        firstId === card.id
      ) {
        return state;
      }

      return {
        ...state,
        phase: 'resolving',
        deck,
        flippedIds: [firstId, card.id],
      };
    }
    case 'RESOLVE': {
      if (state.phase !== 'resolving' || state.flippedIds.length !== 2) {
        return state;
      }

      const firstId = state.flippedIds[0];
      const secondId = state.flippedIds[1];
      if (firstId === undefined || secondId === undefined) {
        return state;
      }

      const first = findCard(state.deck, firstId);
      const second = findCard(state.deck, secondId);
      if (first === undefined || second === undefined) {
        return state;
      }

      if (first.pairId === second.pairId) {
        const deck = state.deck.map((card) =>
          card.id === firstId || card.id === secondId
            ? { ...card, faceUp: true, matched: true }
            : card,
        );
        return {
          ...state,
          phase: deck.every((card) => card.matched) ? 'won' : 'idle',
          deck,
          flippedIds: [],
          moves: state.moves + 1,
          matches: state.matches + 1,
        };
      }

      const deck = state.deck.map((card) =>
        card.id === firstId || card.id === secondId
          ? { ...card, faceUp: false }
          : card,
      );
      return {
        ...state,
        phase: 'idle',
        deck,
        flippedIds: [],
        moves: state.moves + 1,
        misses: state.misses + 1,
      };
    }
  }

  return state;
}
