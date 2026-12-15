import { describe, expect, it } from 'vitest';
import { createDeck, DEFAULT_SYMBOLS } from '../src/game/deck';
import { createRng } from '../src/game/rng';

describe('createDeck', () => {
  it('creates two cards per pair with unique ids', () => {
    const deck = createDeck(DEFAULT_SYMBOLS, 6, createRng(11));
    expect(deck).toHaveLength(12);
    expect(new Set(deck.map((card) => card.id)).size).toBe(12);

    const counts = new Map<string, number>();
    for (const card of deck) {
      counts.set(card.pairId, (counts.get(card.pairId) ?? 0) + 1);
    }
    expect([...counts.values()].every((count) => count === 2)).toBe(true);
  });

  it('starts every card face down and unmatched', () => {
    const deck = createDeck(DEFAULT_SYMBOLS, 4, createRng(11));
    expect(
      deck.every((card) => card.faceUp === false && card.matched === false),
    ).toBe(true);
  });

  it('selects the first pairCount symbols', () => {
    const deck = createDeck(DEFAULT_SYMBOLS, 3, createRng(11));
    const labels = [...new Set(deck.map((card) => card.label))].sort();
    const expected = DEFAULT_SYMBOLS.slice(0, 3)
      .map((definition) => definition.label)
      .sort();
    expect(labels).toEqual(expected);
  });

  it('rejects invalid pair counts and duplicate symbols', () => {
    expect(() => createDeck(DEFAULT_SYMBOLS, 0, createRng(1))).toThrow(
      RangeError,
    );
    expect(() =>
      createDeck(DEFAULT_SYMBOLS, DEFAULT_SYMBOLS.length + 1, createRng(1)),
    ).toThrow(RangeError);
    expect(() =>
      createDeck(
        [
          { symbol: '●', label: 'circle' },
          { symbol: '●', label: 'dot' },
        ],
        1,
        createRng(1),
      ),
    ).toThrow(RangeError);
  });
});
