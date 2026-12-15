import type { GameState } from '../game/types';

export interface BoardStats {
  score: number;
  accuracy: number;
  bestScore: number;
}

export interface BoardProps {
  state: GameState;
  stats: BoardStats;
  announcement: string;
  onFlip: (cardId: string) => void;
  onRestart: () => void;
}

const announcerByRoot = new WeakMap<HTMLElement, HTMLElement>();

function formatAccuracy(accuracy: number): string {
  const clamped = Math.min(1, Math.max(0, accuracy));
  return `${Math.round(clamped * 100)}%`;
}

export function renderBoard(root: HTMLElement, props: BoardProps): void {
  const active = document.activeElement;
  const focusedCardId =
    active instanceof HTMLElement ? active.dataset.cardId : undefined;
  const focusedAction =
    active instanceof HTMLElement ? active.dataset.action : undefined;

  root.replaceChildren();

  const section = document.createElement('section');
  section.className = 'game';
  section.setAttribute('aria-label', 'Echo Cards memory game');

  const header = document.createElement('div');
  header.className = 'game-header';

  const heading = document.createElement('div');
  const title = document.createElement('h1');
  title.textContent = 'Echo Cards';
  const subtitle = document.createElement('p');
  subtitle.className = 'game-subtitle';
  subtitle.textContent =
    props.state.phase === 'won'
      ? 'Board complete — start a new game to play again.'
      : 'Match every pair in as few moves as possible.';
  heading.append(title, subtitle);

  const restart = document.createElement('button');
  restart.type = 'button';
  restart.className = 'button button-primary';
  restart.dataset.action = 'restart';
  restart.textContent = 'New game';
  restart.addEventListener('click', () => props.onRestart());

  header.append(heading, restart);

  const totalPairs = Math.floor(props.state.deck.length / 2);
  const stats = document.createElement('p');
  stats.className = 'game-stats';
  stats.textContent =
    `Moves ${props.state.moves} · Matches ${props.state.matches}/${totalPairs} · ` +
    `Misses ${props.state.misses} · Score ${props.stats.score} · ` +
    `Accuracy ${formatAccuracy(props.stats.accuracy)} · Best ${props.stats.bestScore}`;

  const grid = document.createElement('div');
  grid.className = 'board-grid';
  grid.setAttribute('role', 'group');
  grid.setAttribute('aria-label', 'Memory cards');

  for (const [index, card] of props.state.deck.entries()) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'card';
    button.dataset.cardId = card.id;

    const isFaceUp = card.faceUp || card.matched;
    if (isFaceUp) {
      button.classList.add('is-face-up');
    }
    if (card.matched) {
      button.classList.add('is-matched');
    }

    const stateText = card.matched
      ? 'matched'
      : isFaceUp
        ? 'face up'
        : 'face down';
    button.setAttribute(
      'aria-label',
      isFaceUp ? `${card.label}, ${stateText}` : `Card ${index + 1}, face down`,
    );
    button.setAttribute('aria-pressed', String(isFaceUp));
    if (isFaceUp) {
      button.setAttribute('aria-disabled', 'true');
    }

    const face = document.createElement('span');
    face.className = 'card-face';
    face.setAttribute('aria-hidden', 'true');
    face.textContent = isFaceUp ? card.symbol : '?';
    button.append(face);

    button.addEventListener('click', () => props.onFlip(card.id));
    grid.append(button);
  }

  const existingAnnouncer = announcerByRoot.get(root);
  const announcer = existingAnnouncer ?? document.createElement('div');
  if (existingAnnouncer === undefined) {
    announcer.className = 'visually-hidden';
    announcer.setAttribute('role', 'status');
    announcer.setAttribute('aria-live', 'polite');
    announcer.setAttribute('aria-atomic', 'true');
    announcerByRoot.set(root, announcer);
  }

  section.append(header, stats, grid, announcer);
  root.append(section);
  announcer.textContent = props.announcement;

  if (focusedCardId !== undefined) {
    const target = [...root.querySelectorAll<HTMLButtonElement>('button[data-card-id]')].find(
      (button) => button.dataset.cardId === focusedCardId,
    );
    target?.focus();
  } else if (focusedAction === 'restart') {
    root.querySelector<HTMLButtonElement>('button[data-action="restart"]')?.focus();
  }
}
