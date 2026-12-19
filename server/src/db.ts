import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { getTodayDateString, validateImportPayload } from '../../shared/src/picker.js';
import { createSeedState } from '../../shared/src/seed.js';
import type {
  AppState,
  Game,
  GameMode,
  GameWeight,
  PlayerSettings,
  PlayLog,
  PlayOutcome,
} from '../../shared/src/types.js';

interface GameRow {
  id: string;
  title: string;
  min_playtime: number;
  max_playtime: number;
  setup_time: number;
  weight: string;
  mode: string;
  mood_tags_json: string;
  bgg_url: string;
  notes: string;
  created_at: string;
  updated_at: string;
}

interface PlayRow {
  id: string;
  game_id: string;
  date: string;
  outcome: string;
  score_player1: number | null;
  score_player2: number | null;
  coop_score: number | null;
  duration_minutes: number | null;
  note: string;
  created_at: string;
}

export class GameNightDb {
  public readonly db: DatabaseSync;
  public readonly dbPath: string;

  constructor(dbPath: string) {
    this.dbPath = dbPath;
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    this.db = new DatabaseSync(dbPath);
    this.db.exec('PRAGMA journal_mode = WAL;');
    this.db.exec('PRAGMA foreign_keys = ON;');
    this.initSchema();
    this.seedIfEmpty();
  }

  private initSchema(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS meta (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS games (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        min_playtime INTEGER NOT NULL,
        max_playtime INTEGER NOT NULL,
        setup_time INTEGER NOT NULL,
        weight TEXT NOT NULL,
        mode TEXT NOT NULL,
        mood_tags_json TEXT NOT NULL DEFAULT '[]',
        bgg_url TEXT NOT NULL DEFAULT '',
        notes TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS plays (
        id TEXT PRIMARY KEY,
        game_id TEXT NOT NULL REFERENCES games(id) ON DELETE CASCADE,
        date TEXT NOT NULL,
        outcome TEXT NOT NULL,
        score_player1 REAL,
        score_player2 REAL,
        coop_score REAL,
        duration_minutes INTEGER,
        note TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL
      );
    `);
  }

  private getMeta(key: string): string | null {
    const row = this.db.prepare('SELECT value FROM meta WHERE key = ?').get(key) as
      | { value: string }
      | undefined;
    return row ? row.value : null;
  }

  private setMeta(key: string, value: string): void {
    this.db
      .prepare('INSERT INTO meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value')
      .run(key, value);
  }

  private touchUpdatedAt(): string {
    const now = new Date().toISOString();
    this.setMeta('updated_at', now);
    return now;
  }

  private seedIfEmpty(): void {
    if (this.getMeta('seeded') === '1') return;
    this.writeFullState(createSeedState());
    this.setMeta('seeded', '1');
  }

  private writeFullState(state: AppState): void {
    const insertGame = this.db.prepare(`
      INSERT INTO games (
        id, title, min_playtime, max_playtime, setup_time, weight, mode,
        mood_tags_json, bgg_url, notes, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const insertPlay = this.db.prepare(`
      INSERT INTO plays (
        id, game_id, date, outcome, score_player1, score_player2,
        coop_score, duration_minutes, note, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    this.db.exec('BEGIN IMMEDIATE;');
    try {
      this.db.exec('DELETE FROM plays;');
      this.db.exec('DELETE FROM games;');

      for (const g of state.games) {
        insertGame.run(
          g.id,
          g.title,
          g.minPlaytime,
          g.maxPlaytime,
          g.setupTime,
          g.weight,
          g.mode,
          JSON.stringify(g.moodTags),
          g.bggUrl,
          g.notes,
          g.createdAt,
          g.updatedAt,
        );
      }

      for (const p of state.plays) {
        insertPlay.run(
          p.id,
          p.gameId,
          p.date,
          p.outcome,
          p.scorePlayer1,
          p.scorePlayer2,
          p.coopScore,
          p.durationMinutes,
          p.note,
          p.createdAt,
        );
      }

      this.setMeta('player1_name', state.settings.player1Name);
      this.setMeta('player2_name', state.settings.player2Name);
      this.setMeta('updated_at', state.updatedAt || new Date().toISOString());
      this.setMeta('seeded', '1');
      this.db.exec('COMMIT;');
    } catch (err) {
      this.db.exec('ROLLBACK;');
      throw err;
    }
  }

  public getState(): AppState {
    const gameRows = this.db
      .prepare('SELECT * FROM games ORDER BY LOWER(title) ASC')
      .all() as unknown as GameRow[];
    const playRows = this.db
      .prepare('SELECT * FROM plays ORDER BY date DESC, created_at DESC')
      .all() as unknown as PlayRow[];

    const games: Game[] = gameRows.map((r) => {
      let moodTags: string[] = [];
      try {
        const parsed = JSON.parse(r.mood_tags_json);
        if (Array.isArray(parsed)) moodTags = parsed.map(String);
      } catch {
        moodTags = [];
      }
      return {
        id: r.id,
        title: r.title,
        minPlaytime: r.min_playtime,
        maxPlaytime: r.max_playtime,
        setupTime: r.setup_time,
        weight: r.weight as GameWeight,
        mode: r.mode as GameMode,
        moodTags,
        bggUrl: r.bgg_url,
        notes: r.notes,
        createdAt: r.created_at,
        updatedAt: r.updated_at,
      };
    });

    const plays: PlayLog[] = playRows.map((r) => ({
      id: r.id,
      gameId: r.game_id,
      date: r.date,
      outcome: r.outcome as PlayOutcome,
      scorePlayer1: r.score_player1,
      scorePlayer2: r.score_player2,
      coopScore: r.coop_score,
      durationMinutes: r.duration_minutes,
      note: r.note,
      createdAt: r.created_at,
    }));

    return {
      version: 1,
      settings: {
        player1Name: this.getMeta('player1_name') || 'Me',
        player2Name: this.getMeta('player2_name') || 'Wife',
      },
      games,
      plays,
      updatedAt: this.getMeta('updated_at') || new Date().toISOString(),
    };
  }

  public updateSettings(input: Partial<PlayerSettings>): AppState {
    const p1 = (input.player1Name ?? this.getMeta('player1_name') ?? 'Me').trim().slice(0, 40) || 'Me';
    const p2 = (input.player2Name ?? this.getMeta('player2_name') ?? 'Wife').trim().slice(0, 40) || 'Wife';
    this.setMeta('player1_name', p1);
    this.setMeta('player2_name', p2);
    this.touchUpdatedAt();
    return this.getState();
  }

  public upsertGame(input: Partial<Game> & { title: string }): { game: Game; state: AppState } {
    const now = new Date().toISOString();
    const id = input.id?.trim() || `game-${randomUUID().slice(0, 8)}`;
    const existing = this.db.prepare('SELECT created_at FROM games WHERE id = ?').get(id) as
      | { created_at: string }
      | undefined;

    const minPlaytime = Math.max(1, Math.round(Number(input.minPlaytime) || 20));
    const maxPlaytime = Math.max(minPlaytime, Math.round(Number(input.maxPlaytime) || minPlaytime));
    const setupTime = Math.max(0, Math.round(Number(input.setupTime) || 0));
    const weight: GameWeight =
      input.weight === 'Medium' || input.weight === 'Heavy' ? input.weight : 'Light';
    const mode: GameMode = input.mode === 'coop' ? 'coop' : 'competitive';
    const moodTags = Array.isArray(input.moodTags)
      ? [...new Set(input.moodTags.map((t) => String(t).trim().toLowerCase()).filter(Boolean))]
      : [];

    const game: Game = {
      id,
      title: input.title.trim(),
      minPlaytime,
      maxPlaytime,
      setupTime,
      weight,
      mode,
      moodTags,
      bggUrl: (input.bggUrl ?? '').trim(),
      notes: (input.notes ?? '').trim(),
      createdAt: existing?.created_at || input.createdAt || now,
      updatedAt: now,
    };

    this.db
      .prepare(`
        INSERT INTO games (
          id, title, min_playtime, max_playtime, setup_time, weight, mode,
          mood_tags_json, bgg_url, notes, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          title = excluded.title,
          min_playtime = excluded.min_playtime,
          max_playtime = excluded.max_playtime,
          setup_time = excluded.setup_time,
          weight = excluded.weight,
          mode = excluded.mode,
          mood_tags_json = excluded.mood_tags_json,
          bgg_url = excluded.bgg_url,
          notes = excluded.notes,
          updated_at = excluded.updated_at
      `)
      .run(
        game.id,
        game.title,
        game.minPlaytime,
        game.maxPlaytime,
        game.setupTime,
        game.weight,
        game.mode,
        JSON.stringify(game.moodTags),
        game.bggUrl,
        game.notes,
        game.createdAt,
        game.updatedAt,
      );

    this.touchUpdatedAt();
    return { game, state: this.getState() };
  }

  public deleteGame(id: string): AppState {
    this.db.prepare('DELETE FROM games WHERE id = ?').run(id);
    this.touchUpdatedAt();
    return this.getState();
  }

  public upsertPlay(input: Partial<PlayLog> & { gameId: string }): { play: PlayLog; state: AppState } {
    const gameExists = this.db.prepare('SELECT id FROM games WHERE id = ?').get(input.gameId);
    if (!gameExists) {
      throw new Error(`Game not found: ${input.gameId}`);
    }

    const now = new Date().toISOString();
    const id = input.id?.trim() || `play-${randomUUID().slice(0, 8)}`;
    const existing = this.db.prepare('SELECT created_at FROM plays WHERE id = ?').get(id) as
      | { created_at: string }
      | undefined;

    const toNum = (v: unknown): number | null => {
      if (v === null || v === undefined || v === '') return null;
      const n = Number(v);
      return Number.isFinite(n) ? n : null;
    };

    const validOutcomes: PlayOutcome[] = ['player1', 'player2', 'tie', 'coop_win', 'coop_loss'];
    const outcome: PlayOutcome = validOutcomes.includes(input.outcome as PlayOutcome)
      ? (input.outcome as PlayOutcome)
      : 'player1';

    const play: PlayLog = {
      id,
      gameId: input.gameId,
      date:
        typeof input.date === 'string' && /^\d{4}-\d{2}-\d{2}/.test(input.date)
          ? input.date.slice(0, 10)
          : getTodayDateString(),
      outcome,
      scorePlayer1: toNum(input.scorePlayer1),
      scorePlayer2: toNum(input.scorePlayer2),
      coopScore: toNum(input.coopScore),
      durationMinutes: toNum(input.durationMinutes),
      note: (input.note ?? '').trim(),
      createdAt: existing?.created_at || input.createdAt || now,
    };

    this.db
      .prepare(`
        INSERT INTO plays (
          id, game_id, date, outcome, score_player1, score_player2,
          coop_score, duration_minutes, note, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          game_id = excluded.game_id,
          date = excluded.date,
          outcome = excluded.outcome,
          score_player1 = excluded.score_player1,
          score_player2 = excluded.score_player2,
          coop_score = excluded.coop_score,
          duration_minutes = excluded.duration_minutes,
          note = excluded.note
      `)
      .run(
        play.id,
        play.gameId,
        play.date,
        play.outcome,
        play.scorePlayer1,
        play.scorePlayer2,
        play.coopScore,
        play.durationMinutes,
        play.note,
        play.createdAt,
      );

    this.touchUpdatedAt();
    return { play, state: this.getState() };
  }

  public deletePlay(id: string): AppState {
    this.db.prepare('DELETE FROM plays WHERE id = ?').run(id);
    this.touchUpdatedAt();
    return this.getState();
  }

  public importState(raw: unknown): AppState {
    const validated = validateImportPayload(raw);
    this.writeFullState(validated);
    return this.getState();
  }

  public resetToSeed(): AppState {
    this.writeFullState(createSeedState());
    return this.getState();
  }

  public close(): void {
    this.db.close();
  }
}
