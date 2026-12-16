import { createDeck, DEFAULT_SYMBOLS } from './game/deck';
import { createRng } from './game/rng';
import { computeAccuracy, computeScore } from './game/score';
import { initialState, transition } from './game/state-machine';
import type { GameState, Mode, PlayerId } from './game/types';
import {
  getDefaultStorage,
  loadStoredData,
  recordResult,
  recordVersusResult,
  saveMode,
} from './store/storage';
import { renderBoard } from './ui/board';
import './styles/tokens.css';
import './styles/app.css';

const PAIR_COUNT = 6;

const mountElement = document.getElementById('app');
if (mountElement === null) {
  throw new Error('Echo Cards mount element #app is missing.');
}
const root: HTMLElement = mountElement;

const storage = getDefaultStorage();
let storedData = loadStoredData(storage);
let state: GameState = initialState;
let announcement = 'New game started. Choose a card.';
let revealTimeout: number | undefined;
let winRecorded = false;
let nextStarter: PlayerId = 0;

function createSeed(): number {
  return Math.floor(Math.random() * 0x100000000) >>> 0;
}

function clearRevealTimeout(): void {
  if (revealTimeout !== undefined) {
    window.clearTimeout(revealTimeout);
    revealTimeout = undefined;
  }
}

function playerName(id: PlayerId): string {
  const player = state.players.find((candidate) => candidate.id === id);
  return player !== undefined ? player.name : `Player ${id + 1}`;
}

function render(): void {
  renderBoard(root, {
    state,
    stats: {
      score: computeScore(state),
      accuracy: computeAccuracy(state),
      bestScore: storedData.bestScore,
    },
    series: storedData.versusWins,
    announcement,
    onFlip: handleFlip,
    onRestart: () => startNewGame(),
    onModeChange: handleModeChange,
  });
}

function startNewGame(mode: Mode = state.mode): void {
  clearRevealTimeout();
  winRecorded = false;

  const seed = createSeed();
  const deck = createDeck(DEFAULT_SYMBOLS, PAIR_COUNT, createRng(seed));
  const starter: PlayerId = mode === 'versus' ? nextStarter : 0;
  state = transition(state, { type: 'START', deck, seed, mode, starter });
  nextStarter = mode === 'versus' && starter === 0 ? 1 : 0;
  announcement =
    mode === 'versus'
      ? `New round. ${playerName(starter)} starts. Reveal a card.`
      : 'New game started. Choose a card.';
  render();
}

function handleModeChange(mode: Mode): void {
  if (mode === state.mode) {
    return;
  }
  storedData = saveMode(storage, mode);
  startNewGame(mode);
}

function handleFlip(cardId: string): void {
  const next = transition(state, { type: 'FLIP', cardId });
  if (next === state) {
    return;
  }

  state = next;

  if (state.phase === 'resolving') {
    announcement = 'Checking cards.';
    render();
    revealTimeout = window.setTimeout(resolveTurn, 800);
    return;
  }

  const revealed = state.deck.find((card) => card.id === cardId);
  announcement =
    revealed !== undefined
      ? `Revealed ${revealed.label}. Choose another card.`
      : 'Choose another card.';
  render();
}

function winAnnouncement(current: GameState): string {
  if (current.mode !== 'versus') {
    return (
      `Congratulations! You matched every pair in ${current.moves} moves. ` +
      `Final score ${computeScore(current)}.`
    );
  }

  if (current.winner === 'tie') {
    return `Round over. It is a tie at ${Math.floor(current.deck.length / 2)} pairs each.`;
  }
  if (current.winner === null) {
    return 'Round over.';
  }

  const winner = current.players.find((player) => player.id === current.winner);
  if (winner === undefined) {
    return 'Round over.';
  }
  const loser = current.players.find((player) => player.id !== winner.id);
  const tally =
    loser !== undefined
      ? `${winner.matches} to ${loser.matches}`
      : `${winner.matches} pairs`;
  return `Round over. ${winner.name} wins ${tally}.`;
}

function resolveTurn(): void {
  revealTimeout = undefined;

  const before = state;
  const next = transition(state, { type: 'RESOLVE' });
  if (next === state) {
    return;
  }

  const firstCard = before.deck.find((card) => card.id === before.flippedIds[0]);
  const secondCard = before.deck.find((card) => card.id === before.flippedIds[1]);
  const isMatch =
    firstCard !== undefined &&
    secondCard !== undefined &&
    firstCard.pairId === secondCard.pairId;
  const actorBefore = before.currentPlayer;

  state = next;

  if (state.phase === 'won') {
    if (!winRecorded) {
      winRecorded = true;
      storedData =
        state.mode === 'versus'
          ? recordVersusResult(storage, state.winner)
          : recordResult(storage, {
              score: computeScore(state),
              accuracy: computeAccuracy(state),
              won: true,
            });
    }
    announcement = winAnnouncement(state);
  } else if (isMatch) {
    const label = firstCard !== undefined ? ` ${firstCard.label}.` : '';
    announcement =
      state.mode === 'versus'
        ? `Match!${label} ${playerName(state.currentPlayer)} keeps the turn.`
        : `Match!${label}`;
  } else if (state.mode === 'versus') {
    announcement =
      `No match. ${playerName(actorBefore)} misses — ` +
      `${playerName(state.currentPlayer)}'s turn.`;
  } else {
    announcement = 'No match. Try again.';
  }

  render();
}

startNewGame(storedData.mode);
