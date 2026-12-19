import cors from 'cors';
import express from 'express';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GameNightDb } from './db.js';

export interface AppOptions {
  dbPath?: string;
  staticDir?: string;
}

export function createApp(options: AppOptions = {}) {
  const dbPath = options.dbPath ?? path.resolve('data/game_night.db');
  const staticDir = options.staticDir ?? path.resolve('dist-web');

  const store = new GameNightDb(dbPath);
  const app = express();

  app.use(cors({ origin: true, credentials: false }));
  app.use(express.json({ limit: '5mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, mode: 'server', name: 'Game Night API', db: path.basename(dbPath) });
  });

  app.get('/api/state', (_req, res) => {
    res.json(store.getState());
  });

  app.put('/api/settings', (req, res) => {
    res.json(store.updateSettings(req.body ?? {}));
  });

  // Games
  app.post('/api/games', (req, res) => {
    if (!req.body?.title || !String(req.body.title).trim()) {
      res.status(400).json({ error: 'Game title is required.' });
      return;
    }
    res.status(201).json(store.upsertGame(req.body));
  });

  app.put('/api/games/:id', (req, res) => {
    if (!req.body?.title || !String(req.body.title).trim()) {
      res.status(400).json({ error: 'Game title is required.' });
      return;
    }
    res.json(store.upsertGame({ ...req.body, id: req.params.id }));
  });

  app.delete('/api/games/:id', (req, res) => {
    res.json(store.deleteGame(req.params.id));
  });

  // Plays
  app.post('/api/plays', (req, res) => {
    if (!req.body?.gameId) {
      res.status(400).json({ error: 'gameId is required.' });
      return;
    }
    try {
      res.status(201).json(store.upsertPlay(req.body));
    } catch (err) {
      res.status(404).json({ error: err instanceof Error ? err.message : 'Unable to save play.' });
    }
  });

  app.put('/api/plays/:id', (req, res) => {
    if (!req.body?.gameId) {
      res.status(400).json({ error: 'gameId is required.' });
      return;
    }
    try {
      res.json(store.upsertPlay({ ...req.body, id: req.params.id }));
    } catch (err) {
      res.status(404).json({ error: err instanceof Error ? err.message : 'Unable to update play.' });
    }
  });

  app.delete('/api/plays/:id', (req, res) => {
    res.json(store.deletePlay(req.params.id));
  });

  // Backup Export / Import / Reset
  app.get('/api/export', (_req, res) => {
    const state = store.getState();
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="game-night-backup.json"');
    res.send(JSON.stringify(state, null, 2));
  });

  app.post('/api/import', (req, res) => {
    try {
      const next = store.importState(req.body);
      res.json(next);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Invalid backup JSON.' });
    }
  });

  app.post('/api/reset-seed', (_req, res) => {
    res.json(store.resetToSeed());
  });

  // Static PWA bundle (when built)
  if (fs.existsSync(staticDir)) {
    app.use(express.static(staticDir));
    app.get(/^(?!\/api\/).*/, (_req, res) => {
      res.sendFile(path.join(staticDir, 'index.html'));
    });
  }

  return { app, store };
}

function getLanUrls(port: number): string[] {
  const urls: string[] = [];
  const ifaces = os.networkInterfaces();
  for (const entries of Object.values(ifaces)) {
    for (const info of entries ?? []) {
      if (info.family === 'IPv4' && !info.internal) {
        urls.push(`http://${info.address}:${port}`);
      }
    }
  }
  return urls;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const port = Number(process.env.PORT || 3003);
  const host = process.env.HOST || '0.0.0.0';
  const { app } = createApp();
  app.listen(port, host, () => {
    console.log('Game Night running locally:');
    console.log(`  Desktop: http://localhost:${port}`);
    for (const url of getLanUrls(port)) {
      console.log(`  iPhone Wi-Fi: ${url}`);
    }
  });
}
