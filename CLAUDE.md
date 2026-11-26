# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

- `npm run dev` — Vite dev server.
- `npm run build` — typecheck (`tsc -b`) + production build.
- `npm run lint` — oxlint.
- `npm test` — Vitest (watch); `npx vitest run src/engine.test.ts -t "cartela cheia"` runs a single test.

## Code layout

Phases 1–5 of `docs/architecture.md` §13 are implemented (match history deliberately left out). Expiry: `supabase/functions/cleanup` (deployed without JWT verification; checks a Vault secret) is called by pg_cron; the client purges via `purgeExpired` in `src/storage.ts`.

- `src/engine.ts` — pure game logic: types, `WIN_RULES`, round/draw/undo/rule-switch reducers, and `boxesToGrid` (OCR word boxes → grid). Tested in `src/engine.test.ts`.
- `src/storage.ts` (IndexedDB, one record per game with a `synced` flag) → `src/sync.ts` (anonymous Supabase auth + `save_game` RPC with the whole game snapshot; `synced: false` is the persistent queue, retried with backoff). Config is the committed `.env` (public values only).
- PWA: `vite-plugin-pwa` in `vite.config.ts` precaches everything, including OCR (`src/ocr.ts` bundles the Tesseract worker/core; the dictionary is `public/tesseract/`). No runtime CDN requests. The service worker only exists in `npm run build` + `npm run preview`.
- `supabase/migrations/` — schema, RLS, `save_game` and `health` RPCs. `.github/workflows/keep-alive.yml` calls `health` daily.
- `src/preprocess.ts` → `src/ocr.ts` — image pipeline: adaptive threshold, grid-line removal (the erased-line profile also locates the cells via `findCells`) and white padding. Cards with a grid are read cell by cell (PSM 6, digits only) — whole-image OCR merges adjacent numbers like `29 41 53` into one word. Cards without a grid fall back to sparse OCR + position clustering. Low-confidence readings are kept and flagged (`unsure`) so the review screen highlights them.
- `src/App.tsx` — screen routing (home → cards → review → game) and the `Game` state; `CardReview.tsx` (OCR + manual correction), `GameScreen.tsx`, `ui.tsx` (shared components, brand tokens live in `src/index.css` `@theme`; visual direction in `DESIGN.md`).

## Docs

- `docs/proposal.md` — product spec (what Bingou does, screens, UX rules).
- `docs/architecture.md` — technical architecture (stack, data model, sync, expiry).
- `docs/design-references/` — visual reference images.

Keep the two docs consistent: a product change in `proposal.md` usually needs matching updates in `architecture.md` (data model tables, ER diagram, IndexedDB stores, sync operation types, cleanup steps, flow diagram, phases, acceptance criteria, final decisions).

## Language

All docs and the entire UI are in Brazilian Portuguese. Code identifiers are in English (e.g. `WinRule`, `ROW_OR_COLUMN`, `drawn_numbers`).

## Planned architecture (big picture)

Bingou is a mobile-first, offline-first PWA that OCRs photographed bingo cards and auto-marks drawn numbers.

- **Stack:** React + TypeScript + Tailwind, PWA with Workbox, IndexedDB locally, Supabase (Postgres, Cron, Edge Functions) remotely, Tesseract.js or similar for OCR.
- **IndexedDB is the operational source of truth during play;** Supabase is a remote copy. The checking engine runs entirely on the client and must never block on the network.
- **OCR is decoupled from the checking engine.** OCR output is never final until the user confirms/corrects it.
- **Game model:** a game (`partida`) owns cards and an ordered list of rounds (`rodadas`). The number of rounds isn't known up front: each round is created on demand with the win rule (`ROW_OR_COLUMN` | `DIAGONAL` | `FOUR_CORNERS` | `FULL_CARD`; the DB check constraint on `rounds.rule` must list the same values) the user picks at that moment (`RoundPicker`), stored on the round and switchable at any time. Drawn numbers belong to a round (UNIQUE per `round_id, number`). Marks are derived from card + round's drawn numbers, never stored. Win rules are pure functions in a single `WIN_RULES` map; win is re-evaluated after each number, undo, and rule switch. `null` in a card grid is the free space and counts as marked.
- **Sync:** whole-game snapshots flagged pending in IndexedDB, client-generated UUIDs, idempotent RPC; an op-level `syncQueue` only if snapshots stop being enough (§8.1). Don't rely on background sync events.
- **No image storage:** card photos are only OCR input; they're discarded, never saved locally or remotely.
- **24h retention:** `expires_at` set server-side; Supabase Cron (every 15 min) + Edge Function deletes DB rows idempotently; the client also purges expired games locally, even offline.
- **Security:** RLS, no admin credentials in the frontend; UUIDs are not authorization.

## Diagrams

Docs embed diagrams as inline Mermaid blocks; edit those rather than adding images.
