# Echo Cards

A lightweight browser memory card-matching game. Vanilla TypeScript and
[Vite](https://vite.dev/) — no framework, no backend, no assets, no network
calls.

Flip two cards at a time and match every pair in as few moves as possible.

## How to play

- The board has **12 cards: 6 pairs**, laid out face down.
- Click (or use the keyboard to focus and activate) a card to reveal it, then
  pick a second card.
- **Match** — both cards stay face up. **Miss** — both flip back after a short
  pause.
- Match all 6 pairs to win, then choose **New game** to play again with a
  freshly shuffled board.

### Two-player mode

Choose **Two players** above the board for local pass-and-play on one device:

- A **match** scores a pair for the player whose turn it is and they go again.
- A **miss** flips the cards back and passes the turn to the other player.
- When the board is cleared, the player with more pairs wins; equal pairs is a
  tie. The starter alternates each round and the series score (wins per player)
  is kept between visits.

No network connection is needed — everything happens in the browser.

The six pairs in a game are, in order: circle (●), triangle (▲), square (■),
diamond (◆), star (★), and heart (♥).

## Scoring

| Stat | How it is calculated |
| --- | --- |
| Score | `matches × 100 − misses × 10`, never below 0 |
| Accuracy | `matches ÷ moves` (shown as a percentage) |
| Moves | One move = one pair of flips (a match or a miss) |

A perfect game scores 600. Your best score is kept between visits (see
[Persistence](#persistence)).

## Features

- **Deterministic core** — the deck is shuffled with a seeded RNG
  (Fisher–Yates), so the same seed always produces the same layout. Each new
  game gets a fresh random seed.
- **Pure state machine** — game flow (`idle → one-revealed → resolving → won`)
  lives in `src/game/` with no DOM, UI, or storage imports. Invalid
  transitions are no-ops that return the current state unchanged.
- **Two-player mode** — local pass-and-play with turn stealing on a miss,
  per-player scores, alternating starters, and a persisted series tally.
- **Persistent best score** — stored locally with a versioned schema and
  validation; corrupt or outdated saves fall back to defaults instead of
  breaking the game. Version 1 saves are migrated automatically.
- **Accessible by design** — cards are real `<button>` elements with
  `aria-label`s, a polite `aria-live` announcer reports reveals, matches, and
  misses, focus is preserved across re-renders with a visible
  `:focus-visible` ring, and `prefers-reduced-motion` disables animation.
- **Responsive on every device** — fluid type, spacing, and card sizing from
  280 px phones to large desktops; 4-column board in portrait, 6-column board
  in short landscape viewports, safe-area insets for notched screens,
  `dvh`-safe full-height layout, and 44 px+ touch targets.
- **Tiny** — the production JavaScript bundle is about 4.6 kB gzipped.

## Getting started

Prerequisites: [Node.js](https://nodejs.org/) and npm.

```bash
npm install
npm run dev
```

Then open the URL Vite prints (by default <http://localhost:5173>) in a
browser.

## Commands

| Command | Description |
| --- | --- |
| `npm run dev` | Start the local development server |
| `npm run build` | Type-check and build for production into `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm run typecheck` | Type-check only (`tsc --noEmit`) |
| `npm test` | Run the test suite once |
| `npm run test:watch` | Run the test suite in watch mode |

## Project structure

```text
echo-cards/
├── index.html              # Entry page; mounts the app in <div id="app">
├── src/
│   ├── main.ts             # Bootstrap: seed, game loop, timing, wiring
│   ├── game/               # Pure logic — no DOM, UI, or storage imports
│   │   ├── types.ts        # Mode, Player, Phase, Card, GameState, Action types
│   │   ├── rng.ts          # Seeded RNG (mulberry32-style)
│   │   ├── shuffle.ts      # Fisher–Yates shuffle
│   │   ├── deck.ts         # Default symbols and deck creation
│   │   ├── state-machine.ts# transition() and initialState (solo + versus)
│   │   └── score.ts        # computeScore(), computeAccuracy(), computePlayerScore()
│   ├── store/
│   │   └── storage.ts      # Versioned, validated localStorage persistence
│   ├── ui/
│   │   └── board.ts        # DOM rendering of the board and stats
│   └── styles/
│       ├── tokens.css      # Design tokens (CSS custom properties)
│       └── app.css         # Layout and component styles
└── tests/                  # Vitest suites mirroring the game/store modules
```

## Architecture notes

- **Dependency direction is one-way:** `src/ui/` renders and forwards input,
  `src/store/` only persists, and `src/game/` only computes. `src/main.ts`
  wires them together and owns the 800 ms reveal timer between the second
  flip and resolving the turn.
- **Seeded randomness only.** `Math.random` is used in exactly one place —
  generating the seed for a new game in `src/main.ts`. Everything downstream
  (RNG, shuffle, deck) takes its randomness as an injected parameter, which
  keeps the game logic fully reproducible in tests.
- **Strict TypeScript** — `strict` mode with `noUncheckedIndexedAccess`; no
  `any` and no `@ts-ignore`.

## Persistence

Results are saved to `localStorage` under the key `echo-cards:save:v2`:

```json
{
  "version": 2,
  "mode": "solo",
  "bestScore": 0,
  "bestAccuracy": 0,
  "gamesPlayed": 0,
  "gamesWon": 0,
  "versusWins": [0, 0]
}
```

Solo results update the best score/accuracy when a game is won; versus rounds
update `versusWins` (and `gamesPlayed`). The chosen mode is remembered.

Saves written by the previous version under `echo-cards:save:v1` are migrated
on first load (keeping best score, accuracy, and game counts). Reads are
validated and clamped, writes are best-effort — if storage is unavailable or
the saved data is invalid, the game simply starts from defaults.

## Testing

```bash
npm test
```

The suite (Vitest) covers the seeded RNG, shuffle, deck validation, the
state machine (solo and two-player turn order, including invalid
transitions), scoring, and storage sanitisation/migration — 6 test files,
38 tests:

```text
tests/
├── rng.test.ts
├── shuffle.test.ts
├── deck.test.ts
├── state-machine.test.ts
├── score.test.ts
└── storage.test.ts
```

## Deployment

Static only — there is no server component, no API, and no environment
variables. Build and serve the `dist/` directory with any static host:

```bash
npm run build
```

### GitHub Pages

The repo includes `.github/workflows/deploy.yml` and `vite.config.ts` with a
relative base (`base: './'`), so the game works from a project subpath such as
`https://<user>.github.io/echo-cards/`.

One-time setup:

1. Push this project to a GitHub repository with `main` as the default branch.
2. On GitHub, open **Settings → Pages** and set **Source** to
   **GitHub Actions**.
3. Push to `main` (or run the **Deploy to GitHub Pages** workflow manually
   from the **Actions** tab).
4. Wait for the workflow to finish; the site URL appears in the workflow's
   `deploy` job and under **Settings → Pages**.

## Development rules

Project conventions (layering rules, accessibility requirements, bundle-size
budget, module order) are documented in [AGENTS.md](AGENTS.md). When in
doubt, follow it.

## Credits

Developed by Dinesh Karki.
