import type { Rng } from './rng';
import { shuffle } from './shuffle';
import type { Card, SymbolDef } from './types';

export const DEFAULT_SYMBOLS: readonly SymbolDef[] = [
  { symbol: '●', label: 'circle' },
  { symbol: '▲', label: 'triangle' },
  { symbol: '■', label: 'square' },
  { symbol: '◆', label: 'diamond' },
  { symbol: '★', label: 'star' },
  { symbol: '♥', label: 'heart' },
  { symbol: '☾', label: 'moon' },
  { symbol: '♣', label: 'club' },
];

export function createDeck(
  symbols: readonly SymbolDef[],
  pairCount: number,
  rng: Rng,
): Card[] {
  if (
    !Number.isInteger(pairCount) ||
    pairCount < 1 ||
    pairCount > symbols.length
  ) {
    throw new RangeError(
      'pairCount must be an integer between 1 and symbols.length.',
    );
  }

  const seenSymbols = new Set<string>();
  const seenLabels = new Set<string>();

  for (const { symbol, label } of symbols) {
    if (symbol.trim().length === 0 || label.trim().length === 0) {
      throw new RangeError('Every symbol needs a non-empty symbol and label.');
    }
    if (seenSymbols.has(symbol) || seenLabels.has(label)) {
      throw new RangeError('Symbols and labels must be unique.');
    }
    seenSymbols.add(symbol);
    seenLabels.add(label);
  }

  const unshuffled: Card[] = [];

  for (const [index, definition] of symbols.slice(0, pairCount).entries()) {
    const pairId = `pair-${index}`;
    unshuffled.push(
      {
        id: `${pairId}-a`,
        pairId,
        symbol: definition.symbol,
        label: definition.label,
        faceUp: false,
        matched: false,
      },
      {
        id: `${pairId}-b`,
        pairId,
        symbol: definition.symbol,
        label: definition.label,
        faceUp: false,
        matched: false,
      },
    );
  }

  return shuffle(unshuffled, rng);
}
