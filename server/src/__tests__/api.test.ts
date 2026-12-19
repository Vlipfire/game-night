import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { Server } from 'node:http';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../index.js';

describe('Game Night SQLite API', () => {
  let tmpDir: string;
  let server: Server;
  let baseUrl: string;
  let closeStore: () => void;

  beforeEach(async () => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'game-night-test-'));
    const dbPath = path.join(tmpDir, 'game_night.db');
    const { app, store } = createApp({ dbPath, staticDir: path.join(tmpDir, 'no-static') });
    closeStore = () => store.close();
    await new Promise<void>((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const addr = server.address();
        if (addr && typeof addr === 'object') {
          baseUrl = `http://127.0.0.1:${addr.port}`;
        }
        resolve();
      });
    });
  });

  afterEach(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    closeStore();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('returns health and seeded state (10 games, 5 plays)', async () => {
    const health = await fetch(`${baseUrl}/api/health`).then((r) => r.json());
    expect(health.ok).toBe(true);
    expect(health.mode).toBe('server');

    const state = await fetch(`${baseUrl}/api/state`).then((r) => r.json());
    expect(state.games).toHaveLength(10);
    expect(state.plays).toHaveLength(5);
  });

  it('supports game CRUD, play CRUD, settings update, export/import, and reset', async () => {
    // Update player names
    const updatedSettings = await fetch(`${baseUrl}/api/settings`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ player1Name: 'DJ', player2Name: 'Sarah' }),
    }).then((r) => r.json());
    expect(updatedSettings.settings.player1Name).toBe('DJ');

    // Create game
    const createdGameRes = await fetch(`${baseUrl}/api/games`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: 'Lost Cities',
        minPlaytime: 20,
        maxPlaytime: 30,
        setupTime: 2,
        weight: 'Light',
        mode: 'competitive',
        moodTags: ['quick', 'tense'],
        bggUrl: '',
        notes: 'Push-your-luck card duel.',
      }),
    });
    expect(createdGameRes.status).toBe(201);
    const createdGameData = await createdGameRes.json();
    expect(createdGameData.state.games).toHaveLength(11);
    const gameId = createdGameData.game.id;

    // Create play for that game
    const createdPlayRes = await fetch(`${baseUrl}/api/plays`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        gameId,
        date: '2026-12-18',
        outcome: 'player1',
        scorePlayer1: 72,
        scorePlayer2: 65,
        durationMinutes: 25,
        note: 'Big red expedition payoff!',
      }),
    });
    expect(createdPlayRes.status).toBe(201);
    const createdPlayData = await createdPlayRes.json();
    expect(createdPlayData.state.plays).toHaveLength(6);

    // Export JSON
    const exported = await fetch(`${baseUrl}/api/export`).then((r) => r.json());
    expect(exported.games).toHaveLength(11);
    expect(exported.plays).toHaveLength(6);

    // Delete game cascades play deletion
    const afterDelete = await fetch(`${baseUrl}/api/games/${gameId}`, {
      method: 'DELETE',
    }).then((r) => r.json());
    expect(afterDelete.games).toHaveLength(10);
    expect(afterDelete.plays).toHaveLength(5);

    // Re-import exported state restores 11 games / 6 plays
    const afterImport = await fetch(`${baseUrl}/api/import`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(exported),
    }).then((r) => r.json());
    expect(afterImport.games).toHaveLength(11);
    expect(afterImport.plays).toHaveLength(6);

    // Reset seed restores defaults
    const afterReset = await fetch(`${baseUrl}/api/reset-seed`, {
      method: 'POST',
    }).then((r) => r.json());
    expect(afterReset.games).toHaveLength(10);
    expect(afterReset.plays).toHaveLength(5);
    expect(afterReset.settings.player1Name).toBe('Me');
  });
});
