export type Phase = 'idle' | 'one-revealed' | 'resolving' | 'won';

export type Mode = 'solo' | 'versus';

export type PlayerId = 0 | 1;

export type Winner = PlayerId | 'tie' | null;

export interface PlayerState {
  id: PlayerId;
  name: string;
  matches: number;
  misses: number;
}

export interface SymbolDef {
  symbol: string;
  label: string;
}

export interface Card {
  id: string;
  pairId: string;
  symbol: string;
  label: string;
  faceUp: boolean;
  matched: boolean;
}

export interface GameState {
  phase: Phase;
  deck: readonly Card[];
  flippedIds: readonly string[];
  seed: number;
  moves: number;
  matches: number;
  misses: number;
  mode: Mode;
  players: readonly PlayerState[];
  currentPlayer: PlayerId;
  starter: PlayerId;
  winner: Winner;
}

export type Action =
  | {
      type: 'START';
      deck: readonly Card[];
      seed: number;
      mode?: Mode;
      starter?: PlayerId;
    }
  | { type: 'FLIP'; cardId: string }
  | { type: 'RESOLVE' };
