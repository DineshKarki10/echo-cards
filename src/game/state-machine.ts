import type {
  Action,
  Card,
  GameState,
  Mode,
  PlayerId,
  PlayerState,
  Winner,
} from './types';

const PLAYER_NAMES: readonly [string, string] = ['Player 1', 'Player 2'];

export function createPlayer(id: PlayerId): PlayerState {
  return {
    id,
    name: PLAYER_NAMES[id],
    matches: 0,
    misses: 0,
  };
}

export const initialState: GameState = {
  phase: 'idle',
  deck: [],
  flippedIds: [],
  seed: 0,
  moves: 0,
  matches: 0,
  misses: 0,
  mode: 'solo',
  players: [createPlayer(0)],
  currentPlayer: 0,
  starter: 0,
  winner: null,
};

function createPlayers(mode: Mode): PlayerState[] {
  return mode === 'versus'
    ? [createPlayer(0), createPlayer(1)]
    : [createPlayer(0)];
}

function otherPlayer(id: PlayerId): PlayerId {
  return id === 0 ? 1 : 0;
}

function withPlayer(
  players: readonly PlayerState[],
  id: PlayerId,
  update: (player: PlayerState) => PlayerState,
): PlayerState[] {
  return players.map((player) => (player.id === id ? update(player) : player));
}

function winnerOf(players: readonly PlayerState[]): Winner {
  const first = players[0];
  const second = players[1];

  if (first === undefined) {
    return null;
  }
  if (second === undefined) {
    return 0;
  }
  if (first.matches === second.matches) {
    return 'tie';
  }
  return first.matches > second.matches ? 0 : 1;
}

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

      const mode: Mode = action.mode ?? 'solo';
      const starter: PlayerId =
        mode === 'versus' ? (action.starter ?? 0) : 0;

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
        mode,
        players: createPlayers(mode),
        currentPlayer: starter,
        starter,
        winner: null,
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
        const players = withPlayer(state.players, state.currentPlayer, (player) => ({
          ...player,
          matches: player.matches + 1,
        }));
        const complete = deck.every((card) => card.matched);

        return {
          ...state,
          phase: complete ? 'won' : 'idle',
          deck,
          flippedIds: [],
          moves: state.moves + 1,
          matches: state.matches + 1,
          players,
          winner: complete ? winnerOf(players) : null,
        };
      }

      const deck = state.deck.map((card) =>
        card.id === firstId || card.id === secondId
          ? { ...card, faceUp: false }
          : card,
      );
      const players = withPlayer(state.players, state.currentPlayer, (player) => ({
        ...player,
        misses: player.misses + 1,
      }));

      return {
        ...state,
        phase: 'idle',
        deck,
        flippedIds: [],
        moves: state.moves + 1,
        misses: state.misses + 1,
        players,
        currentPlayer:
          state.mode === 'versus' ? otherPlayer(state.currentPlayer) : 0,
      };
    }
  }

  return state;
}
