export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface StoredData {
  version: 1;
  bestScore: number;
  bestAccuracy: number;
  gamesPlayed: number;
  gamesWon: number;
}

export interface GameResult {
  score: number;
  accuracy: number;
  won: boolean;
}

export const STORAGE_KEY = 'echo-cards:save:v1';

export const defaultStoredData: Readonly<StoredData> = {
  version: 1,
  bestScore: 0,
  bestAccuracy: 0,
  gamesPlayed: 0,
  gamesWon: 0,
};

const CURRENT_VERSION = 1;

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

function sanitizeStoredData(value: unknown): StoredData {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return { ...defaultStoredData };
  }

  const record = value as Record<string, unknown>;
  if (record.version !== CURRENT_VERSION) {
    return { ...defaultStoredData };
  }

  const gamesPlayed = sanitizeCount(record.gamesPlayed);
  return {
    version: CURRENT_VERSION,
    bestScore: sanitizeCount(record.bestScore),
    bestAccuracy: sanitizeAccuracy(record.bestAccuracy),
    gamesPlayed,
    gamesWon: Math.min(gamesPlayed, sanitizeCount(record.gamesWon)),
  };
}

export function loadStoredData(storage: KeyValueStorage | null): StoredData {
  if (storage === null) {
    return { ...defaultStoredData };
  }

  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (raw === null) {
      return { ...defaultStoredData };
    }
    const parsed: unknown = JSON.parse(raw);
    return sanitizeStoredData(parsed);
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

export function recordResult(
  storage: KeyValueStorage | null,
  result: GameResult,
): StoredData {
  const current = loadStoredData(storage);
  const updated: StoredData = {
    version: CURRENT_VERSION,
    bestScore: Math.max(current.bestScore, sanitizeCount(result.score)),
    bestAccuracy: Math.max(current.bestAccuracy, sanitizeAccuracy(result.accuracy)),
    gamesPlayed: current.gamesPlayed + 1,
    gamesWon: current.gamesWon + (result.won ? 1 : 0),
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
