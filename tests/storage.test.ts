import { describe, expect, it } from 'vitest';
import {
  defaultStoredData,
  loadStoredData,
  recordResult,
  saveStoredData,
  STORAGE_KEY,
} from '../src/store/storage';
import type { KeyValueStorage, StoredData } from '../src/store/storage';

function createFakeStorage(initialValue?: string): KeyValueStorage {
  const values = new Map<string, string>();
  if (initialValue !== undefined) {
    values.set(STORAGE_KEY, initialValue);
  }
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => {
      values.set(key, value);
    },
  };
}

const sampleData: StoredData = {
  version: 1,
  bestScore: 420,
  bestAccuracy: 0.75,
  gamesPlayed: 3,
  gamesWon: 2,
};

describe('storage', () => {
  it('returns defaults when nothing is stored', () => {
    expect(loadStoredData(createFakeStorage())).toEqual(defaultStoredData);
    expect(loadStoredData(null)).toEqual(defaultStoredData);
  });

  it('roundtrips saved data', () => {
    const storage = createFakeStorage();
    saveStoredData(storage, sampleData);
    expect(loadStoredData(storage)).toEqual(sampleData);
  });

  it('falls back to defaults for corrupt JSON', () => {
    expect(loadStoredData(createFakeStorage('{not json'))).toEqual(
      defaultStoredData,
    );
  });

  it('falls back to defaults for wrong shape or version', () => {
    const wrongType = JSON.stringify({ version: 1, bestScore: 'high' });
    const wrongVersion = JSON.stringify({ ...sampleData, version: 2 });
    expect(loadStoredData(createFakeStorage(wrongType))).toEqual(
      defaultStoredData,
    );
    expect(loadStoredData(createFakeStorage(wrongVersion))).toEqual(
      defaultStoredData,
    );
  });

  it('never throws when the underlying storage throws', () => {
    const throwingStorage: KeyValueStorage = {
      getItem: () => {
        throw new Error('denied');
      },
      setItem: () => {
        throw new Error('denied');
      },
    };

    expect(loadStoredData(throwingStorage)).toEqual(defaultStoredData);
    expect(() => saveStoredData(throwingStorage, sampleData)).not.toThrow();
  });

  it('recordResult keeps the best score and accuracy and counts the game', () => {
    const storage = createFakeStorage();
    saveStoredData(storage, {
      version: 1,
      bestScore: 100,
      bestAccuracy: 0.5,
      gamesPlayed: 2,
      gamesWon: 1,
    });

    const updated = recordResult(storage, {
      score: 80,
      accuracy: 0.8,
      won: true,
    });

    expect(updated.bestScore).toBe(100);
    expect(updated.bestAccuracy).toBe(0.8);
    expect(updated.gamesPlayed).toBe(3);
    expect(updated.gamesWon).toBe(2);
    expect(loadStoredData(storage)).toEqual(updated);
  });
});
