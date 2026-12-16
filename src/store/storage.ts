import type { Mode, Winner } from '../game/types';

export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface StoredData {
  version: 2;
  mode: Mode;
  bestScore: number;
  bestAccuracy: number;
  gamesPlayed: number;
  gamesWon: number;
  versusWins: readonly [number, number];
}

export interface GameResult {
  score: number;
  accuracy: number;
  won: boolean;
}

export const STORAGE_KEY = 'echo-cards:save:v2';
export const LEGACY_STORAGE_KEY = 'echo-cards:save:v1';

const CURRENT_VERSION = 2;
const LEGACY_VERSION = 1;

export const defaultStoredData: Readonly<StoredData> = {
  version: CURRENT_VERSION,
  mode: 'solo',
  bestScore: 0,
  bestAccuracy: 0,
  gamesPlayed: 0,
  gamesWon: 0,
  versusWins: [0, 0],
};

function sanitizeCount(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0
    ? Math.floor(value)
    : 0;
}

function sanitizeAccuracy(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.min(1, Math.max(0, value))
    : 0;
}

function sanitizeMode(value: unknown): Mode {
  return value === 'versus' ? 'versus' : 'solo';
}

function sanitizeVersusWins(value: unknown): readonly [number, number] {
  if (!Array.isArray(value)) {
    return [0, 0];
  }
  return [sanitizeCount(value[0]), sanitizeCount(value[1])];
}

function sanitizeStoredData(value: unknown): StoredData {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return { ...defaultStoredData };
  }

  const record = value as Record<string, unknown>;
  if (record.version !== CURRENT_VERSION && record.version !== LEGACY_VERSION) {
    return { ...defaultStoredData };
  }

  const gamesPlayed = sanitizeCount(record.gamesPlayed);
  const base = {
    version: CURRENT_VERSION,
    mode: 'solo',
    bestScore: sanitizeCount(record.bestScore),
    bestAccuracy: sanitizeAccuracy(record.bestAccuracy),
    gamesPlayed,
    gamesWon: Math.min(gamesPlayed, sanitizeCount(record.gamesWon)),
    versusWins: [0, 0] as const,
  } satisfies StoredData;

  if (record.version === LEGACY_VERSION) {
    return base;
  }

  return {
    ...base,
    mode: sanitizeMode(record.mode),
    versusWins: sanitizeVersusWins(record.versusWins),
  };
}

function parseStored(raw: string | null): StoredData {
  if (raw === null) {
    return { ...defaultStoredData };
  }

  try {
    const parsed: unknown = JSON.parse(raw);
    return sanitizeStoredData(parsed);
  } catch {
    return { ...defaultStoredData };
  }
}

export function loadStoredData(storage: KeyValueStorage | null): StoredData {
  if (storage === null) {
    return { ...defaultStoredData };
  }

  try {
    const current = storage.getItem(STORAGE_KEY);
    if (current !== null) {
      return parseStored(current);
    }
    return parseStored(storage.getItem(LEGACY_STORAGE_KEY));
  } catch {
    return { ...defaultStoredData };
  }
}

export function saveStoredData(
  storage: KeyValueStorage | null,
  data: StoredData,
): void {
  if (storage === null) {
    return;
  }

  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(sanitizeStoredData(data)));
  } catch {
    // Persistence is best-effort; storage failures must not break the game.
  }
}

export function saveMode(
  storage: KeyValueStorage | null,
  mode: Mode,
): StoredData {
  const current = loadStoredData(storage);
  const updated: StoredData = { ...current, mode };
  saveStoredData(storage, updated);
  return updated;
}

export function recordResult(
  storage: KeyValueStorage | null,
  result: GameResult,
): StoredData {
  const current = loadStoredData(storage);
  const updated: StoredData = {
    ...current,
    bestScore: Math.max(current.bestScore, sanitizeCount(result.score)),
    bestAccuracy: Math.max(current.bestAccuracy, sanitizeAccuracy(result.accuracy)),
    gamesPlayed: current.gamesPlayed + 1,
    gamesWon: current.gamesWon + (result.won ? 1 : 0),
  };

  saveStoredData(storage, updated);
  return updated;
}

export function recordVersusResult(
  storage: KeyValueStorage | null,
  winner: Winner,
): StoredData {
  const current = loadStoredData(storage);
  const wins: [number, number] = [
    current.versusWins[0],
    current.versusWins[1],
  ];

  if (winner === 0) {
    wins[0] += 1;
  } else if (winner === 1) {
    wins[1] += 1;
  }

  const updated: StoredData = {
    ...current,
    gamesPlayed: current.gamesPlayed + 1,
    versusWins: wins,
  };

  saveStoredData(storage, updated);
  return updated;
}

export function getDefaultStorage(): KeyValueStorage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}
