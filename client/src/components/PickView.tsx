import {
  Clock,
  Dices,
  ExternalLink,
  Handshake,
  NotebookPen,
  RotateCcw,
  Sparkles,
  Swords,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  filterAndScoreGames,
  getAllMoodTags,
  pickWeightedGame,
} from '@shared/picker';
import type {
  Game,
  GameMode,
  GameWeight,
  PickFilters,
  PlayLog,
  WeightedCandidate,
} from '@shared/types';

interface PickViewProps {
  games: Game[];
  plays: PlayLog[];
  onLogGame: (gameId: string) => void;
}

const TIME_OPTIONS: Array<{ label: string; sub?: string; value: number | null }> = [
  { label: 'Any', value: null },
  { label: '30m', value: 30 },
  { label: '45m', sub: 'bedtime', value: 45 },
  { label: '60m', value: 60 },
  { label: '90m', value: 90 },
];

const WEIGHT_OPTIONS: Array<GameWeight | 'Any'> = ['Any', 'Light', 'Medium', 'Heavy'];
const MODE_OPTIONS: Array<{ label: string; value: GameMode | 'Any' }> = [
  { label: 'Any', value: 'Any' },
  { label: 'Competitive', value: 'competitive' },
  { label: 'Co-op', value: 'coop' },
];

function weightBadgeClass(weight: GameWeight): string {
  if (weight === 'Light') return 'bg-sky-500/15 text-sky-300 border-sky-500/30';
  if (weight === 'Medium') return 'bg-amber-500/15 text-amber-300 border-amber-500/30';
  return 'bg-purple-500/15 text-purple-300 border-purple-500/30';
}

export function PickView({ games, plays, onLogGame }: PickViewProps) {
  const [filters, setFilters] = useState<PickFilters>({
    maxTotalMinutes: null,
    weight: 'Any',
    mode: 'Any',
    moodTag: null,
  });
  const [pickedId, setPickedId] = useState<string | null>(null);
  const [rolling, setRolling] = useState(false);

  const moodTags = useMemo(() => getAllMoodTags(games), [games]);
  const candidates = useMemo(
    () => filterAndScoreGames(games, plays, filters),
    [games, plays, filters],
  );

  const picked: WeightedCandidate | null = useMemo(() => {
    if (!pickedId) return null;
    return candidates.find((c) => c.game.id === pickedId) ?? null;
  }, [candidates, pickedId]);

  const hasActiveFilter =
    filters.maxTotalMinutes !== null ||
    filters.weight !== 'Any' ||
    filters.mode !== 'Any' ||
    filters.moodTag !== null;

  function rollPick(excludeCurrent = false) {
    if (candidates.length === 0) return;
    setRolling(true);
    const chosen = pickWeightedGame(candidates, excludeCurrent ? pickedId : null);
    window.setTimeout(() => {
      setPickedId(chosen?.game.id ?? null);
      setRolling(false);
    }, 180);
  }

  function clearFilters() {
    setFilters({ maxTotalMinutes: null, weight: 'Any', mode: 'Any', moodTag: null });
    setPickedId(null);
  }

  return (
    <div className="space-y-4 px-4 pb-28 pt-3">
      {/* Fast Filters Card */}
      <section className="rounded-3xl border border-[#332E42] bg-[#1C1924] p-4 shadow-sm">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-[#A69EB5]">
            Total time (incl. setup)
          </h2>
          {hasActiveFilter && (
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex items-center gap-1 text-xs font-medium text-amber-400 hover:text-amber-300"
            >
              <RotateCcw className="h-3 w-3" />
              Reset
            </button>
          )}
        </div>

        <div className="mt-2.5 grid grid-cols-5 gap-1.5">
          {TIME_OPTIONS.map((opt) => {
            const active = filters.maxTotalMinutes === opt.value;
            return (
              <button
                key={opt.label}
                type="button"
                onClick={() => setFilters((f) => ({ ...f, maxTotalMinutes: opt.value }))}
                className={`flex flex-col items-center justify-center rounded-xl border px-1 py-2 text-xs font-semibold transition ${
                  active
                    ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                    : 'border-[#332E42] bg-[#262232]/70 text-[#D7CFE3] hover:bg-[#2E293C]'
                }`}
              >
                <span>{opt.label}</span>
                {opt.sub && (
                  <span className="text-[10px] font-normal opacity-80">{opt.sub}</span>
                )}
              </button>
            );
          })}
        </div>

        <div className="mt-3.5 grid grid-cols-2 gap-3">
          <div>
            <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#A69EB5]">
              Complexity
            </div>
            <div className="flex flex-wrap gap-1.5">
              {WEIGHT_OPTIONS.map((w) => {
                const active = filters.weight === w;
                return (
                  <button
                    key={w}
                    type="button"
                    onClick={() => setFilters((f) => ({ ...f, weight: w }))}
                    className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                      active
                        ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                        : 'border-[#332E42] bg-[#262232]/60 text-[#D7CFE3]'
                    }`}
                  >
                    {w}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#A69EB5]">
              Style
            </div>
            <div className="flex flex-wrap gap-1.5">
              {MODE_OPTIONS.map((m) => {
                const active = filters.mode === m.value;
                return (
                  <button
                    key={m.label}
                    type="button"
                    onClick={() => setFilters((f) => ({ ...f, mode: m.value }))}
                    className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                      active
                        ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                        : 'border-[#332E42] bg-[#262232]/60 text-[#D7CFE3]'
                    }`}
                  >
                    {m.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {moodTags.length > 0 && (
          <div className="mt-3.5">
            <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#A69EB5]">
              Mood
            </div>
            <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5">
              <button
                type="button"
                onClick={() => setFilters((f) => ({ ...f, moodTag: null }))}
                className={`shrink-0 rounded-full border px-3 py-1 text-xs font-medium transition ${
                  filters.moodTag === null
                    ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                    : 'border-[#332E42] bg-[#262232]/60 text-[#C8C0D6]'
                }`}
              >
                All
              </button>
              {moodTags.map((tag) => {
                const active = filters.moodTag === tag;
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() =>
                      setFilters((f) => ({ ...f, moodTag: f.moodTag === tag ? null : tag }))
                    }
                    className={`shrink-0 rounded-full border px-3 py-1 text-xs font-medium capitalize transition ${
                      active
                        ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                        : 'border-[#332E42] bg-[#262232]/60 text-[#C8C0D6]'
                    }`}
                  >
                    {tag}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/* Hero Pick CTA / Winner Card */}
      <section className="rounded-3xl border border-amber-500/30 bg-gradient-to-br from-[#231E2E] via-[#1C1924] to-[#261D1C] p-4 shadow-lg">
        {!picked ? (
          <div className="flex flex-col items-center py-2 text-center">
            <div className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-xs font-medium text-amber-300">
              <Sparkles className="h-3.5 w-3.5" />
              {candidates.length} {candidates.length === 1 ? 'game fits' : 'games fit'} tonight
            </div>
            <p className="mb-4 max-w-xs text-xs text-[#C8C0D6]">
              Weighted toward games you haven&apos;t played recently (including setup time).
            </p>
            <button
              type="button"
              disabled={candidates.length === 0}
              onClick={() => rollPick(false)}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-amber-500 px-5 py-3.5 text-base font-bold text-[#14111A] shadow-md shadow-amber-500/20 transition active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Dices className={`h-5 w-5 ${rolling ? 'animate-dice-roll' : ''}`} />
              {candidates.length === 0 ? 'No matching games' : 'Pick for us'}
            </button>
          </div>
        ) : (
          <div className="animate-pop-in">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-amber-300">
                  <Sparkles className="h-3 w-3" />
                  Tonight&apos;s Pick
                </div>
                <h3 className="mt-1.5 text-2xl font-bold tracking-tight text-[#FAF6F0]">
                  {picked.game.title}
                </h3>
              </div>
              {picked.game.bggUrl && (
                <a
                  href={picked.game.bggUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-[#3E3850] bg-[#2A2538] px-2.5 py-1.5 text-xs font-medium text-[#E8E0F2] hover:bg-[#342E45]"
                >
                  BGG
                  <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>

            <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-xs">
              <span className="inline-flex items-center gap-1 rounded-lg bg-[#2A2538] px-2 py-1 font-medium text-[#FAF6F0]">
                <Clock className="h-3.5 w-3.5 text-amber-400" />
                {picked.totalMin}–{picked.totalMax}m total
                <span className="text-[#A69EB5]">({picked.game.setupTime}m setup)</span>
              </span>
              <span className={`rounded-lg border px-2 py-0.5 font-medium ${weightBadgeClass(picked.game.weight)}`}>
                {picked.game.weight}
              </span>
              <span
                className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 font-medium ${
                  picked.game.mode === 'coop'
                    ? 'border-emerald-500/30 bg-emerald-500/15 text-emerald-300'
                    : 'border-rose-500/30 bg-rose-500/15 text-rose-300'
                }`}
              >
                {picked.game.mode === 'coop' ? (
                  <>
                    <Handshake className="h-3 w-3" /> Co-op
                  </>
                ) : (
                  <>
                    <Swords className="h-3 w-3" /> Competitive
                  </>
                )}
              </span>
            </div>

            <p className="mt-2.5 text-xs font-medium text-amber-200/90">
              {picked.reason}
              {picked.playCount > 0 ? ` · ${picked.playCount} logged` : ''}
            </p>
            {picked.game.notes && (
              <p className="mt-1 text-xs leading-relaxed text-[#C8C0D6]">{picked.game.notes}</p>
            )}

            <div className="mt-4 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => onLogGame(picked.game.id)}
                className="flex items-center justify-center gap-1.5 rounded-xl bg-amber-500 px-3 py-2.5 text-sm font-bold text-[#14111A] transition active:scale-[0.98]"
              >
                <NotebookPen className="h-4 w-4" />
                Log this play
              </button>
              <button
                type="button"
                disabled={candidates.length <= 1}
                onClick={() => rollPick(true)}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-[#3E3850] bg-[#262232] px-3 py-2.5 text-sm font-semibold text-[#FAF6F0] transition active:scale-[0.98] disabled:opacity-40"
              >
                <Dices className={`h-4 w-4 ${rolling ? 'animate-dice-roll' : ''}`} />
                Pick another
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Matching Shelf */}
      <section>
        <div className="mb-2 flex items-center justify-between px-1">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[#A69EB5]">
            Matching Games ({candidates.length})
          </h3>
          <span className="text-[11px] text-[#8E869E]">Stalest first</span>
        </div>

        {candidates.length === 0 ? (
          <div className="rounded-2xl border border-[#332E42] bg-[#1C1924] p-6 text-center">
            <p className="text-sm font-medium text-[#D7CFE3]">No games match those filters.</p>
            <button
              type="button"
              onClick={clearFilters}
              className="mt-3 rounded-xl bg-amber-500/20 px-4 py-2 text-xs font-semibold text-amber-300"
            >
              Show all games
            </button>
          </div>
        ) : (
          <div className="space-y-2.5">
            {candidates.map((c) => {
              const isSelected = picked?.game.id === c.game.id;
              return (
                <div
                  key={c.game.id}
                  onClick={() => setPickedId(c.game.id)}
                  className={`cursor-pointer rounded-2xl border p-3.5 transition ${
                    isSelected
                      ? 'border-amber-400/70 bg-[#262030]'
                      : 'border-[#332E42] bg-[#1C1924] hover:border-[#4A435E]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="truncate text-sm font-semibold text-[#FAF6F0]">
                          {c.game.title}
                        </span>
                        {c.playCount === 0 && (
                          <span className="shrink-0 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-300">
                            Unplayed
                          </span>
                        )}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-[#A69EB5]">
                        <span>
                          {c.totalMin}–{c.totalMax}m total
                        </span>
                        <span>·</span>
                        <span>{c.game.weight}</span>
                        <span>·</span>
                        <span className={c.game.mode === 'coop' ? 'text-emerald-300' : 'text-rose-300'}>
                          {c.game.mode === 'coop' ? 'Co-op' : 'Competitive'}
                        </span>
                        <span>·</span>
                        <span>
                          {c.daysSinceLastPlay === null
                            ? 'Never played'
                            : c.daysSinceLastPlay === 0
                              ? 'Today'
                              : `${c.daysSinceLastPlay}d ago`}
                        </span>
                      </div>
                      {c.game.moodTags.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-1">
                          {c.game.moodTags.slice(0, 4).map((tag) => (
                            <span
                              key={tag}
                              className="rounded-md bg-[#262232] px-1.5 py-0.5 text-[10px] capitalize text-[#C8C0D6]"
                            >
                              {tag}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onLogGame(c.game.id);
                      }}
                      className="shrink-0 rounded-xl border border-[#3E3850] bg-[#262232] px-3 py-1.5 text-xs font-semibold text-amber-300 hover:bg-[#322C42]"
                    >
                      Log
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
