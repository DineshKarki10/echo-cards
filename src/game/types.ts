export type Phase = 'idle' | 'one-revealed' | 'resolving' | 'won';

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
}

export type Action =
  | { type: 'START'; deck: readonly Card[]; seed: number }
  | { type: 'FLIP'; cardId: string }
  | { type: 'RESOLVE' };
