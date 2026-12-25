# Game Night (`game_night`) — MVP Spec

## Purpose
Tablet & phone-first app to **play 6 classic 3D board games together (2–4 players + CPU bots)**, pick a game from your shelf, and log plays/scores. Ships as an Android tablet APK (Capacitor), GitHub Pages PWA, and local SQLite server.

## Architecture (Triple Target)
- **Android Tablet App (APK)**: Capacitor native wrapper (`com.vlipfire.gamenight`) bundling React + Three.js for offline tablet play.
- **GitHub Pages PWA**: Static PWA hosting both the app and stateless QR Secret Key / Secret Ticket companion routes (`#cn=...`, `#ttr=...`).
- **Local Server Mode**: Express 5 + Node 24 `node:sqlite` (`data/game_night.db`) on LAN.
- **Backup**: Full JSON export/import works in all modes.

## 3D Tabletop Arcade (`Play 3D`)
1. **Property Tycoon (Official 40-Tile Monopoly, 2–4P + Bots)**: 8 color groups, 4 railroads, 2 utilities (4×/10× dice), open Auctions, Debt resolution (sell houses 50% / mortgage before bankruptcy), unmortgage (+10%), player-to-player trading, Jail + Get Out of Jail Free, 16 Chance & 16 Chest cards, bank 32H/12H supply, Title Deed inspector, optional Free Parking jackpot house rule.
2. **Codenames (Classic & 2P Duet, 3D + QR Keys)**: 3D flipping 5×5 word grid + scannable QR codes opening secret phone key cards at `https://vlipfire.github.io/game-night/#cn=...` (plus offline peek).
3. **Ticket to Ride (3 Editions: USA / Europe / Nordic, 2–4P + Bots)**: 3D continental maps with miniature 3D train cars, 2P double-route lock, Europe Ferries, Tunnels & 3D Stations, Nordic Star hubs, pass-and-play privacy curtain, and optional `#ttr=...` Secret Tickets QR code.
4. **Island Settlers (Catan-style, 2–4P)**: 19-hex island (54 vertices, 72 edges), snake setup, Robber, roads/settlements/cities, 3:1 trade, Longest Road, first to 8 VP.
5. **Connect 4 (2P + Smart Bot)**: Sculpted 7×6 frame, physics-drop discs, undo, glowing winning 4.
6. **Chutes & Ladders (2–4P + Bots)**: 10×10 board, 3D ladders, curved chutes, tumbling 3D die.

## Core Tracker Screens
- **Pick**: Fast filters (total time incl. setup, complexity, mode, mood tags) + recency-weighted randomizer.
- **Log**: Mode-aware play/score logger + filterable history.
- **Stats**: Total plays, hours, H2H scoreboard, co-op record, per-game breakdown, unplayed shelf.
- **Shelf**: Editable 10-game seed library + BGG links.
- **Settings**: Player names, storage meter, LAN URL sync, JSON export/import, reset seed.

## Verification Criteria
- Spec `< 60` lines.
- All Vitest tests (6 game engines, QR codecs, picker, SQLite API) pass.
- Typecheck, server/client/standalone builds, and `dist-android/GameNight-Tablet.apk` succeed.
- GitHub Pages returns HTTP 200 and updated APK is uploaded to Google Drive.
