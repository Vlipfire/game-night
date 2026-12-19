import { Calendar, Clock, Pencil, Plus, Trash2, Trophy, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { getTodayDateString } from '@shared/picker';
import type { Game, PlayerSettings, PlayLog, PlayOutcome } from '@shared/types';

interface LogViewProps {
  games: Game[];
  plays: PlayLog[];
  settings: PlayerSettings;
  preselectedGameId: string | null;
  onClearPreselect: () => void;
  onSavePlay: (input: Omit<PlayLog, 'id' | 'createdAt'> & { id?: string }) => Promise<void>;
  onDeletePlay: (id: string) => Promise<void>;
}

function defaultDuration(game?: Game): string {
  if (!game) return '30';
  return String(Math.round((game.minPlaytime + game.maxPlaytime) / 2));
}

function parseOptionalNumber(val: string): number | null {
  const trimmed = val.trim();
  if (!trimmed) return null;
  const n = Number(trimmed);
  return Number.isFinite(n) ? n : null;
}

export function LogView({
  games,
  plays,
  settings,
  preselectedGameId,
  onClearPreselect,
  onSavePlay,
  onDeletePlay,
}: LogViewProps) {
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [gameId, setGameId] = useState<string>(games[0]?.id ?? '');
  const [date, setDate] = useState<string>(getTodayDateString());
  const [outcome, setOutcome] = useState<PlayOutcome>('player1');
  const [scoreP1, setScoreP1] = useState('');
  const [scoreP2, setScoreP2] = useState('');
  const [coopScore, setCoopScore] = useState('');
  const [duration, setDuration] = useState('');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [filterGameId, setFilterGameId] = useState<string>('all');

  const gameById = useMemo(() => new Map(games.map((g) => [g.id, g])), [games]);
  const selectedGame = gameById.get(gameId);

  function openNewForm(targetGameId?: string) {
    const g = (targetGameId ? gameById.get(targetGameId) : undefined) ?? games[0];
    setEditingId(null);
    setGameId(g?.id ?? '');
    setDate(getTodayDateString());
    setOutcome(g?.mode === 'coop' ? 'coop_win' : 'player1');
    setScoreP1('');
    setScoreP2('');
    setCoopScore('');
    setDuration(defaultDuration(g));
    setNote('');
    setFormOpen(true);
  }

  function openEditForm(play: PlayLog) {
    setEditingId(play.id);
    setGameId(play.gameId);
    setDate(play.date);
    setOutcome(play.outcome);
    setScoreP1(play.scorePlayer1 !== null ? String(play.scorePlayer1) : '');
    setScoreP2(play.scorePlayer2 !== null ? String(play.scorePlayer2) : '');
    setCoopScore(play.coopScore !== null ? String(play.coopScore) : '');
    setDuration(play.durationMinutes !== null ? String(play.durationMinutes) : '');
    setNote(play.note);
    setFormOpen(true);
  }

  useEffect(() => {
    if (preselectedGameId) {
      openNewForm(preselectedGameId);
      onClearPreselect();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preselectedGameId]);

  function handleGameChange(nextId: string) {
    setGameId(nextId);
    const g = gameById.get(nextId);
    if (!g) return;
    setOutcome(g.mode === 'coop' ? 'coop_win' : 'player1');
    if (!editingId) {
      setDuration(defaultDuration(g));
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!gameId) return;
    setSaving(true);
    try {
      const isCoop = selectedGame?.mode === 'coop';
      await onSavePlay({
        ...(editingId ? { id: editingId } : {}),
        gameId,
        date,
        outcome,
        scorePlayer1: isCoop ? null : parseOptionalNumber(scoreP1),
        scorePlayer2: isCoop ? null : parseOptionalNumber(scoreP2),
        coopScore: isCoop ? parseOptionalNumber(coopScore) : null,
        durationMinutes: parseOptionalNumber(duration),
        note: note.trim(),
      });
      setFormOpen(false);
      setEditingId(null);
    } finally {
      setSaving(false);
    }
  }

  const filteredPlays = useMemo(() => {
    if (filterGameId === 'all') return plays;
    return plays.filter((p) => p.gameId === filterGameId);
  }, [plays, filterGameId]);

  function outcomeLabel(o: PlayOutcome): string {
    if (o === 'player1') return `${settings.player1Name} won`;
    if (o === 'player2') return `${settings.player2Name} won`;
    if (o === 'tie') return 'Tie game';
    if (o === 'coop_win') return 'Team Win';
    return 'Team Loss';
  }

  function outcomeStyle(o: PlayOutcome): string {
    if (o === 'player1') return 'bg-amber-500/15 text-amber-300 border-amber-500/30';
    if (o === 'player2') return 'bg-rose-500/15 text-rose-300 border-rose-500/30';
    if (o === 'tie') return 'bg-slate-500/20 text-slate-300 border-slate-500/30';
    if (o === 'coop_win') return 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30';
    return 'bg-red-500/15 text-red-300 border-red-500/30';
  }

  return (
    <div className="space-y-4 px-4 pb-28 pt-3">
      {/* Quick Add CTA / Inline Form */}
      {!formOpen ? (
        <button
          type="button"
          disabled={games.length === 0}
          onClick={() => openNewForm()}
          className="flex w-full items-center justify-center gap-2 rounded-2xl bg-amber-500 px-4 py-3 text-sm font-bold text-[#14111A] shadow-md shadow-amber-500/15 transition active:scale-[0.98] disabled:opacity-40"
        >
          <Plus className="h-4 w-4" />
          Log a Play
        </button>
      ) : (
        <form
          onSubmit={handleSubmit}
          className="rounded-3xl border border-amber-500/35 bg-[#1C1924] p-4 shadow-lg animate-pop-in"
        >
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-base font-bold text-[#FAF6F0]">
              {editingId ? 'Edit Play' : 'Log a Play'}
            </h2>
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="rounded-lg p-1.5 text-[#A69EB5] hover:bg-white/10"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="space-y-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-[#A69EB5]">Game</label>
              <select
                value={gameId}
                onChange={(e) => handleGameChange(e.target.value)}
                className="w-full rounded-xl border border-[#332E42] bg-[#262232] px-3 py-2.5 text-sm text-[#FAF6F0] focus:border-amber-400 focus:outline-none"
                required
              >
                {games.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.title} ({g.mode === 'coop' ? 'Co-op' : 'Competitive'})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#A69EB5]">Date</label>
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full rounded-xl border border-[#332E42] bg-[#262232] px-3 py-2 text-sm text-[#FAF6F0] focus:border-amber-400 focus:outline-none"
                  required
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#A69EB5]">
                  Duration (min)
                </label>
                <input
                  type="number"
                  min="1"
                  inputMode="numeric"
                  placeholder="30"
                  value={duration}
                  onChange={(e) => setDuration(e.target.value)}
                  className="w-full rounded-xl border border-[#332E42] bg-[#262232] px-3 py-2 text-sm text-[#FAF6F0] focus:border-amber-400 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-[#A69EB5]">Outcome</label>
              {selectedGame?.mode === 'coop' ? (
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { val: 'coop_win' as PlayOutcome, label: 'Team Win' },
                    { val: 'coop_loss' as PlayOutcome, label: 'Team Loss' },
                  ].map((opt) => (
                    <button
                      key={opt.val}
                      type="button"
                      onClick={() => setOutcome(opt.val)}
                      className={`rounded-xl border px-3 py-2 text-sm font-semibold transition ${
                        outcome === opt.val
                          ? opt.val === 'coop_win'
                            ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
                            : 'border-red-400 bg-red-500/20 text-red-200'
                          : 'border-[#332E42] bg-[#262232] text-[#C8C0D6]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { val: 'player1' as PlayOutcome, label: settings.player1Name },
                    { val: 'player2' as PlayOutcome, label: settings.player2Name },
                    { val: 'tie' as PlayOutcome, label: 'Tie' },
                  ].map((opt) => (
                    <button
                      key={opt.val}
                      type="button"
                      onClick={() => setOutcome(opt.val)}
                      className={`truncate rounded-xl border px-2 py-2 text-sm font-semibold transition ${
                        outcome === opt.val
                          ? opt.val === 'player1'
                            ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                            : opt.val === 'player2'
                              ? 'border-rose-400 bg-rose-500/20 text-rose-200'
                              : 'border-slate-300 bg-slate-500/20 text-white'
                          : 'border-[#332E42] bg-[#262232] text-[#C8C0D6]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {selectedGame?.mode === 'coop' ? (
              <div>
                <label className="mb-1 block text-xs font-medium text-[#A69EB5]">
                  Team Score (optional)
                </label>
                <input
                  type="number"
                  inputMode="numeric"
                  placeholder="Optional"
                  value={coopScore}
                  onChange={(e) => setCoopScore(e.target.value)}
                  className="w-full rounded-xl border border-[#332E42] bg-[#262232] px-3 py-2 text-sm text-[#FAF6F0] focus:border-amber-400 focus:outline-none"
                />
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="mb-1 block text-xs font-medium text-amber-300/90">
                    {settings.player1Name} Score
                  </label>
                  <input
                    type="number"
                    inputMode="numeric"
                    placeholder="Optional"
                    value={scoreP1}
                    onChange={(e) => setScoreP1(e.target.value)}
                    className="w-full rounded-xl border border-[#332E42] bg-[#262232] px-3 py-2 text-sm text-[#FAF6F0] focus:border-amber-400 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-rose-300/90">
                    {settings.player2Name} Score
                  </label>
                  <input
                    type="number"
                    inputMode="numeric"
                    placeholder="Optional"
                    value={scoreP2}
                    onChange={(e) => setScoreP2(e.target.value)}
                    className="w-full rounded-xl border border-[#332E42] bg-[#262232] px-3 py-2 text-sm text-[#FAF6F0] focus:border-amber-400 focus:outline-none"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="mb-1 block text-xs font-medium text-[#A69EB5]">
                1-line Note
              </label>
              <input
                type="text"
                maxLength={140}
                placeholder="e.g., Nail-biter finish after bedtime"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className="w-full rounded-xl border border-[#332E42] bg-[#262232] px-3 py-2 text-sm text-[#FAF6F0] focus:border-amber-400 focus:outline-none"
              />
            </div>

            <div className="flex gap-2 pt-1">
              <button
                type="submit"
                disabled={saving}
                className="flex-1 rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-bold text-[#14111A] disabled:opacity-50"
              >
                {saving ? 'Saving…' : editingId ? 'Update Play' : 'Save Play'}
              </button>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="rounded-xl border border-[#332E42] bg-[#262232] px-4 py-2.5 text-sm font-semibold text-[#C8C0D6]"
              >
                Cancel
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Filter Bar */}
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-[#A69EB5]">
          Play History ({filteredPlays.length})
        </h3>
        <select
          value={filterGameId}
          onChange={(e) => setFilterGameId(e.target.value)}
          className="rounded-xl border border-[#332E42] bg-[#1C1924] px-2.5 py-1.5 text-xs text-[#E8E0F2] focus:outline-none"
        >
          <option value="all">All games</option>
          {games.map((g) => (
            <option key={g.id} value={g.id}>
              {g.title}
            </option>
          ))}
        </select>
      </div>

      {/* Play Feed */}
      {filteredPlays.length === 0 ? (
        <div className="rounded-2xl border border-[#332E42] bg-[#1C1924] p-6 text-center text-sm text-[#A69EB5]">
          No plays logged yet.
        </div>
      ) : (
        <div className="space-y-2.5">
          {filteredPlays.map((play) => {
            const g = gameById.get(play.gameId);
            const hasCompScores = play.scorePlayer1 !== null || play.scorePlayer2 !== null;
            return (
              <div
                key={play.id}
                className="rounded-2xl border border-[#332E42] bg-[#1C1924] p-3.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-[#FAF6F0]">
                        {g?.title ?? 'Deleted Game'}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${outcomeStyle(play.outcome)}`}
                      >
                        <Trophy className="h-2.5 w-2.5" />
                        {outcomeLabel(play.outcome)}
                      </span>
                    </div>

                    <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-[#A69EB5]">
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="h-3 w-3" />
                        {play.date}
                      </span>
                      {play.durationMinutes !== null && (
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          {play.durationMinutes}m
                        </span>
                      )}
                      {hasCompScores && (
                        <span className="rounded-md bg-[#262232] px-1.5 py-0.5 font-medium text-[#E8E0F2]">
                          {settings.player1Name} {play.scorePlayer1 ?? '–'} : {play.scorePlayer2 ?? '–'} {settings.player2Name}
                        </span>
                      )}
                      {play.coopScore !== null && (
                        <span className="rounded-md bg-[#262232] px-1.5 py-0.5 font-medium text-emerald-300">
                          Score {play.coopScore}
                        </span>
                      )}
                    </div>

                    {play.note && (
                      <p className="mt-1.5 text-xs text-[#D7CFE3]">&ldquo;{play.note}&rdquo;</p>
                    )}
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEditForm(play)}
                      aria-label="Edit play"
                      className="rounded-lg p-1.5 text-[#A69EB5] hover:bg-white/10 hover:text-white"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (window.confirm('Delete this play log?')) {
                          void onDeletePlay(play.id);
                        }
                      }}
                      aria-label="Delete play"
                      className="rounded-lg p-1.5 text-[#A69EB5] hover:bg-red-500/15 hover:text-red-300"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
