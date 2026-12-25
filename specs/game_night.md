# Game Night (`game_night`) — MVP Spec

## Purpose
Tablet & phone-first app for two players to **play 3D classic board games together**, pick a game from their shelf, and log plays/scores. Ships as an Android tablet APK (Capacitor), a GitHub Pages PWA, and a local SQLite server.

## Architecture (Triple Target)
- **Android Tablet App (APK)**: Capacitor native wrapper (`com.vlipfire.gamenight`) bundling the React + Three.js app for offline tablet play.
- **Standalone / GitHub Pages PWA**: Static React + Vite + Tailwind + Three.js PWA with pruned `localStorage` persistence and optional LAN URL sync.
- **Local Server Mode**: Express 5 + Node 24 `node:sqlite` single-file DB (`data/game_night.db`) on LAN.
- **Backup**: Full JSON export/import works in all modes.

## Data Model
- **PlayerSettings**: `player1Name` (default `Me`), `player2Name` (default `Wife`).
- **Game**: `id`, `title`, `minPlaytime`, `maxPlaytime`, `setupTime`, `weight` (`Light` | `Medium` | `Heavy`), `mode` (`competitive` | `coop`), `moodTags[]`, `bggUrl`, `notes`, timestamps.
- **PlayLog**: `id`, `gameId`, `date` (`YYYY-MM-DD`), `outcome`, `scorePlayer1`, `scorePlayer2`, `coopScore`, `durationMinutes`, `note`, `createdAt`.

## Core Screens
1. **Play 3D (Tablet Arcade)**: Four playable Three.js 3D tabletop games with touch orbit/zoom, camera presets (`3D/Top/P1/P2`), Web Audio SFX, rules sheet, and one-tap **Save to Game Night Log**:
   - **Connect 4 (3D)**: Sculpted 7×6 frame, physics-drop discs, undo, glowing 4-in-a-row win highlight.
   - **Chutes & Ladders (3D)**: 10×10 serpentine board, 3D wooden ladders, curved chutes, hopping pawns, tumbling 3D die.
   - **Property Tycoon (3D, Monopoly-style)**: 24-tile board, $1,500 cash, monopolies, 3D houses & hotels, Chance/Chest cards, Jail, Free Parking pot, bankruptcy or net-worth finish.
   - **Island Settlers (3D, Catan-style)**: 19-hex island (54 vertices, 72 edges), snake setup, resource harvesting, Robber on 7, roads/settlements/cities, 3:1 trade, Longest Road (+2 VP), first to 8 VP.
2. **Pick**: Fast filters (total time incl. setup, complexity, mode, mood tags) + recency-weighted randomizer.
3. **Log**: Mode-aware play/score logger + filterable history.
4. **Stats**: Total plays, hours, H2H scoreboard, co-op record, per-game breakdown, unplayed shelf.
5. **Shelf**: Editable 10-game seed library + BGG links.
6. **Settings Modal**: Player names, storage meter, optional LAN URL sync, JSON export/import, reset seed.

## Verification Criteria
- Spec remains `< 60` lines.
- All Vitest tests (game engines, picker, SQLite API) pass.
- Typecheck, server/client/standalone builds, and Android debug APK build (`dist-android/GameNight-Tablet.apk`) succeed.
- GitHub Pages live URL returns HTTP 200.
