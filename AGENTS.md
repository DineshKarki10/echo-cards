## Project- Echo Cards
Lightweight browser memory card-matching game. Vanilla TypeScript + Vite.
No backend, no framework, no asset files. Static deploy only.

## Stack
- TypeScript strict (`noUncheckedIndexedAccess`, no `any`, no `@ts-ignore`)
- Vite + vanilla DOM + CSS. No React/Vue, no CSS framework, no icon library
- Persistence: `localStorage` only. No network calls, no analytics

## Structure
- `src/game/` — pure logic (types, rng, shuffle, deck, state-machine, score). Zero DOM imports.
- `src/ui/` — DOM rendering and input only
- `src/store/` — versioned localStorage with schema validation
- `src/styles/` — `tokens.css` (custom properties) + `app.css`

## Commands
- `npm run dev` — local server
- `npm run typecheck` — must be clean 
- `npm run build` — must succeed; JS ≤ 50 KB gzipped

## Rules
- Game logic in `src/game/` must not import DOM, UI, or storage
- Seeded RNG only; `Math.random` allowed only in the seed generator in `main.ts`
- No new dependencies without approval
- No `TODO` comments, no dead code, no `@ts-ignore`
- Accessibility: cards are `<button>` with `aria-label`; `aria-live` announcer; `:focus-visible` ring; respect `prefers-reduced-motion`
- Invalid state-machine transitions return the same state object
- Never throw from storage reads; validate and fall back to defaults

## Process
1. Print the file tree first; wait for "go" before writing code
2. One module per turn, in dependency order: types → rng → shuffle → deck → state-machine → score → storage → board → main → styles → tests
3. After each module: 3-line summary (file, exports, tests) — then stop
4. Do not touch files outside the current module
5. Ambiguity → list assumptions in ≤ 100 words; do not ask questions
6. No prose outside the code block and the summary