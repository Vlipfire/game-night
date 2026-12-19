# Game Night (`game_night`) — MVP Spec

## Purpose
Lightweight, phone-first web app for two players to pick a 2-player board game quickly and log plays/scores. Optimized for iPhone Safari Home Screen install and local-first storage.

## Architecture (Dual Local-First)
- **Local Server Mode**: Express 5 + Node 24 `node:sqlite` single-file DB (`data/game_night.db`) serving the PWA on LAN for instant phone testing.
- **Standalone / GitHub Pages Mode**: Static React + Vite + Tailwind PWA with pruned `localStorage` persistence (well under Safari's 5 MB limit) and optional LAN URL sync.
- **Offline Build**: Single-file HTML bundle via `vite-plugin-singlefile`.
- **Backup**: Full JSON export/import works in both modes.

## Data Model
- **PlayerSettings**: `player1Name` (default `Me`), `player2Name` (default `Wife`).
- **Game**: `id`, `title`, `minPlaytime`, `maxPlaytime`, `setupTime` (minutes), `weight` (`Light` | `Medium` | `Heavy`), `mode` (`competitive` | `coop`), `moodTags[]`, `bggUrl`, `notes`, timestamps.
- **PlayLog**: `id`, `gameId`, `date` (`YYYY-MM-DD`), `outcome` (`player1` | `player2` | `tie` | `coop_win` | `coop_loss`), `scorePlayer1`, `scorePlayer2`, `coopScore`, `durationMinutes`, `note`, `createdAt`.

## Core Screens (Bottom Tab Bar)
1. **Pick (Default)**: Fast filters for total time available including setup (`Any`, `30m`, `45m`, `60m`, `90m`), complexity (`Light`/`Medium`/`Heavy`), mode (`Competitive`/`Co-op`), and mood tags. Hero **"Pick for us"** randomizer weighted toward unplayed and least-recently-played games, with reroll (excluding current pick), BGG link, and one-tap **Log this play**.
2. **Log**: Quick play entry form (mode-aware outcome & scores, duration, 1-line note) plus filterable play history with edit/delete.
3. **Stats**: Total plays, hours played, unique games played, competitive head-to-head scoreboard & win-rate bar, co-op win/loss record, per-game breakdown, and unplayed shelf list.
4. **Shelf**: Searchable, editable game library seeded with 10 popular 2-player games (Sky Team, Jaipur, Patchwork, Codenames: Duet, Splendor Duel, 7 Wonders Duel, Azul, Cascadia, Wingspan, Spirit Island) and 5 sample plays.
5. **Settings Modal**: Player names, storage usage meter & sync status, optional LAN URL reconnect, JSON export/import, reset to seed, and iOS install guide.

## iPhone Safari PWA & Deploy
- `manifest.webmanifest`, `apple-touch-icon` (180), 192/512 PNG icons, `apple-mobile-web-app-capable`, `viewport-fit=cover` safe-area padding, dismissible iOS "Add to Home Screen" banner.
- `sw.js`: Network-First for HTML/navigation so Home Screen installs auto-update on deploy; bypasses external origins and `/api/`.
- External fetches enforce `{ mode: 'cors', credentials: 'omit' }` with timeouts; zero background polling.
- Vite `base: './'` + GitHub Actions `.github/workflows/deploy-pages.yml` (`build` -> `deploy` with `needs: build`) to `https://vlipfire.github.io/game-night/`.

## Verification Criteria
- `specs/game_night.md` is strictly under 60 lines.
- TypeScript check, Vitest unit/API tests, client/server/standalone builds all pass.
- Local SQLite server responds HTTP 200 on LAN URL and GitHub Pages live URL responds HTTP 200.
