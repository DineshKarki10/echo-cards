import { computePlayerScore } from '../game/score';
import type { GameState, Mode, PlayerState } from '../game/types';

export interface BoardStats {
  score: number;
  accuracy: number;
  bestScore: number;
}

export interface BoardProps {
  state: GameState;
  stats: BoardStats;
  series: readonly [number, number];
  announcement: string;
  onFlip: (cardId: string) => void;
  onRestart: () => void;
  onModeChange: (mode: Mode) => void;
}

const announcerByRoot = new WeakMap<HTMLElement, HTMLElement>();

function formatAccuracy(accuracy: number): string {
  const clamped = Math.min(1, Math.max(0, accuracy));
  return `${Math.round(clamped * 100)}%`;
}

function plural(count: number, singular: string): string {
  return `${count} ${count === 1 ? singular : `${singular}s`}`;
}

function subtitleFor(state: GameState): string {
  if (state.mode === 'versus') {
    return state.phase === 'won'
      ? 'Round complete — start a new round to play again.'
      : 'Pass and play. A match keeps your turn; a miss passes it.';
  }
  return state.phase === 'won'
    ? 'Board complete — start a new game to play again.'
    : 'Match every pair in as few moves as possible.';
}

function renderModeSwitch(
  current: Mode,
  onModeChange: (mode: Mode) => void,
): HTMLElement {
  const group = document.createElement('div');
  group.className = 'mode-switch';
  group.setAttribute('role', 'group');
  group.setAttribute('aria-label', 'Game mode');

  const options: readonly { mode: Mode; label: string }[] = [
    { mode: 'solo', label: 'Solo' },
    { mode: 'versus', label: 'Two players' },
  ];

  for (const option of options) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'mode-option';
    button.dataset.action = `mode-${option.mode}`;
    button.setAttribute('aria-pressed', String(current === option.mode));
    if (current === option.mode) {
      button.classList.add('is-active');
    }
    button.textContent = option.label;
    button.addEventListener('click', () => {
      if (current !== option.mode) {
        onModeChange(option.mode);
      }
    });
    group.append(button);
  }

  return group;
}

function renderPlayerPanel(
  player: PlayerState,
  isCurrent: boolean,
  wins: number,
): HTMLElement {
  const panel = document.createElement('div');
  panel.className = 'player-panel';
  panel.setAttribute('role', 'group');
  if (isCurrent) {
    panel.classList.add('is-current');
  }

  const top = document.createElement('div');
  top.className = 'player-top';

  const name = document.createElement('p');
  name.className = 'player-name';
  name.textContent = player.name;

  const score = document.createElement('p');
  score.className = 'player-score';
  score.textContent = String(computePlayerScore(player));

  top.append(name, score);

  const detail = document.createElement('p');
  detail.className = 'player-detail';
  detail.textContent = `${plural(player.matches, 'pair')} · ${plural(wins, 'win')}`;

  panel.append(top, detail);

  if (isCurrent) {
    const badge = document.createElement('p');
    badge.className = 'player-badge';
    badge.textContent = 'Your turn';
    panel.append(badge);
  }

  panel.setAttribute(
    'aria-label',
    `${player.name}${isCurrent ? ', your turn' : ''}: score ${computePlayerScore(player)}, ` +
      `${plural(player.matches, 'pair')}, ${plural(wins, 'win')}`,
  );

  return panel;
}

function renderPlayers(
  state: GameState,
  series: readonly [number, number],
): HTMLElement {
  const container = document.createElement('div');
  container.className = 'players';
  container.setAttribute('role', 'group');
  container.setAttribute('aria-label', 'Players');

  for (const player of state.players) {
    const isCurrent = state.phase !== 'won' && state.currentPlayer === player.id;
    container.append(renderPlayerPanel(player, isCurrent, series[player.id]));
  }

  return container;
}

function resultTextFor(state: GameState): string | null {
  if (state.phase !== 'won' || state.mode !== 'versus') {
    return null;
  }
  if (state.winner === 'tie') {
    return 'Round drawn — both players found the same number of pairs.';
  }
  if (state.winner === null) {
    return null;
  }
  const winner = state.players.find((player) => player.id === state.winner);
  if (winner === undefined) {
    return null;
  }
  const loser = state.players.find((player) => player.id !== winner.id);
  const tally =
    loser === undefined
      ? plural(winner.matches, 'pair')
      : `${winner.matches}–${loser.matches}`;
  return `${winner.name} wins this round, ${tally}.`;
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
  subtitle.textContent = subtitleFor(props.state);
  heading.append(title, subtitle);

  const restart = document.createElement('button');
  restart.type = 'button';
  restart.className = 'button button-primary';
  restart.dataset.action = 'restart';
  restart.textContent = props.state.mode === 'versus' ? 'New round' : 'New game';
  restart.addEventListener('click', () => props.onRestart());

  header.append(heading, restart);

  const modeSwitch = renderModeSwitch(
    props.state.mode,
    props.onModeChange,
  );

  const resultText = resultTextFor(props.state);
  const banner = document.createElement('p');
  banner.className = 'game-result';
  if (resultText !== null) {
    banner.textContent = resultText;
  } else {
    banner.hidden = true;
  }

  let summary: HTMLElement;
  if (props.state.mode === 'versus') {
    summary = renderPlayers(props.state, props.series);
  } else {
    const totalPairs = Math.floor(props.state.deck.length / 2);
    const stats = document.createElement('p');
    stats.className = 'game-stats';
    stats.textContent =
      `Moves ${props.state.moves} · Matches ${props.state.matches}/${totalPairs} · ` +
      `Misses ${props.state.misses} · Score ${props.stats.score} · ` +
      `Accuracy ${formatAccuracy(props.stats.accuracy)} · Best ${props.stats.bestScore}`;
    summary = stats;
  }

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

  section.append(
    header,
    modeSwitch,
    banner,
    summary,
    grid,
    announcer,
  );
  root.append(section);
  announcer.textContent = props.announcement;

  if (focusedCardId !== undefined) {
    const target = [...root.querySelectorAll<HTMLButtonElement>('button[data-card-id]')].find(
      (button) => button.dataset.cardId === focusedCardId,
    );
    target?.focus();
  } else if (focusedAction !== undefined) {
    const target = [...root.querySelectorAll<HTMLButtonElement>('button[data-action]')].find(
      (button) => button.dataset.action === focusedAction,
    );
    target?.focus();
  }
}
