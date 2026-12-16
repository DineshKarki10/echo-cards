import { describe, expect, it } from 'vitest';
import {
  defaultStoredData,
  LEGACY_STORAGE_KEY,
  loadStoredData,
  recordResult,
  recordVersusResult,
  saveMode,
  saveStoredData,
  STORAGE_KEY,
} from '../src/store/storage';
import type { KeyValueStorage, StoredData } from '../src/store/storage';

function createFakeStorage(initialValue?: string): KeyValueStorage {
  const values = new Map<string, string>();
  if (initialValue !== undefined) {
    values.set(STORAGE_KEY, initialValue);
  }
  return createStorageFrom(values);
}

function createStorageFrom(values: Map<string, string>): KeyValueStorage {
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => {
      values.set(key, value);
    },
  };
}

const sampleData: StoredData = {
  version: 2,
  mode: 'versus',
  bestScore: 420,
  bestAccuracy: 0.75,
  gamesPlayed: 3,
  gamesWon: 2,
  versusWins: [2, 1],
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
    const wrongShape = JSON.stringify({ version: 2, bestScore: 'high' });
    const wrongVersion = JSON.stringify({ ...sampleData, version: 3 });
    expect(loadStoredData(createFakeStorage(wrongShape))).toEqual(
      defaultStoredData,
    );
    expect(loadStoredData(createFakeStorage(wrongVersion))).toEqual(
      defaultStoredData,
    );
  });

  it('migrates legacy v1 saves instead of discarding them', () => {
    const legacy = JSON.stringify({
      version: 1,
      bestScore: 300,
      bestAccuracy: 0.6,
      gamesPlayed: 4,
      gamesWon: 3,
    });
    const values = new Map<string, string>([[LEGACY_STORAGE_KEY, legacy]]);

    expect(loadStoredData(createStorageFrom(values))).toEqual({
      version: 2,
      mode: 'solo',
      bestScore: 300,
      bestAccuracy: 0.6,
      gamesPlayed: 4,
      gamesWon: 3,
      versusWins: [0, 0],
    });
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
    expect(() => recordVersusResult(throwingStorage, 0)).not.toThrow();
    expect(() => saveMode(throwingStorage, 'versus')).not.toThrow();
  });

  it('recordResult keeps the best score and accuracy and counts the game', () => {
    const storage = createFakeStorage();
    saveStoredData(storage, {
      version: 2,
      mode: 'solo',
      bestScore: 100,
      bestAccuracy: 0.5,
      gamesPlayed: 2,
      gamesWon: 1,
      versusWins: [0, 0],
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

  it('recordVersusResult tallies wins and leaves solo bests alone', () => {
    const storage = createFakeStorage();
    saveStoredData(storage, {
      version: 2,
      mode: 'versus',
      bestScore: 100,
      bestAccuracy: 0.5,
      gamesPlayed: 2,
      gamesWon: 1,
      versusWins: [0, 0],
    });

    let updated = recordVersusResult(storage, 1);
    updated = recordVersusResult(storage, 1);
    updated = recordVersusResult(storage, 0);
    updated = recordVersusResult(storage, 'tie');

    expect(updated.versusWins).toEqual([1, 2]);
    expect(updated.gamesPlayed).toBe(6);
    expect(updated.gamesWon).toBe(1);
    expect(updated.bestScore).toBe(100);
    expect(updated.mode).toBe('versus');
    expect(loadStoredData(storage)).toEqual(updated);
  });

  it('saveMode persists the preferred mode without touching scores', () => {
    const storage = createFakeStorage();
    saveStoredData(storage, sampleData);

    const updated = saveMode(storage, 'solo');

    expect(updated.mode).toBe('solo');
    expect(updated.bestScore).toBe(sampleData.bestScore);
    expect(updated.versusWins).toEqual(sampleData.versusWins);
    expect(loadStoredData(storage).mode).toBe('solo');
  });
});
