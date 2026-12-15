import { createDeck, DEFAULT_SYMBOLS } from './game/deck';
import { createRng } from './game/rng';
import { computeAccuracy, computeScore } from './game/score';
import { initialState, transition } from './game/state-machine';
import type { GameState } from './game/types';
import {
  getDefaultStorage,
  loadStoredData,
  recordResult,
} from './store/storage';
import { renderBoard } from './ui/board';
import './styles/tokens.css';
import './styles/app.css';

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

function createSeed(): number {
  return Math.floor(Math.random() * 0x100000000) >>> 0;
}

function clearRevealTimeout(): void {
  if (revealTimeout !== undefined) {
    window.clearTimeout(revealTimeout);
    revealTimeout = undefined;
  }
}

function render(): void {
  renderBoard(root, {
    state,
    stats: {
      score: computeScore(state),
      accuracy: computeAccuracy(state),
      bestScore: storedData.bestScore,
    },
    announcement,
    onFlip: handleFlip,
    onRestart: startNewGame,
  });
}

function startNewGame(): void {
  clearRevealTimeout();
  winRecorded = false;

  const seed = createSeed();
  const deck = createDeck(DEFAULT_SYMBOLS, 6, createRng(seed));
  state = transition(state, { type: 'START', deck, seed });
  announcement = 'New game started. Choose a card.';
  render();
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

  state = next;

  if (state.phase === 'won') {
    const score = computeScore(state);
    const accuracy = computeAccuracy(state);
    if (!winRecorded) {
      storedData = recordResult(storage, { score, accuracy, won: true });
      winRecorded = true;
    }
    announcement =
      `Congratulations! You matched every pair in ${state.moves} moves. ` +
      `Final score ${score}.`;
  } else if (isMatch) {
    announcement =
      firstCard !== undefined ? `Match! ${firstCard.label}.` : 'Match!';
  } else {
    announcement = 'No match. Try again.';
  }

  render();
}

startNewGame();
