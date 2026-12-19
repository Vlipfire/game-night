import { Handshake, Sparkles, Swords } from 'lucide-react';
import { useMemo } from 'react';
import { computeStats } from '@shared/picker';
import type { Game, PlayerSettings, PlayLog } from '@shared/types';

interface StatsViewProps {
  games: Game[];
  plays: PlayLog[];
  settings: PlayerSettings;
  onLogGame: (gameId: string) => void;
}

export function StatsView({ games, plays, settings, onLogGame }: StatsViewProps) {
  const stats = useMemo(() => computeStats(games, plays), [games, plays]);
  const totalHours = (stats.totalMinutes / 60).toFixed(stats.totalMinutes % 60 === 0 ? 0 : 1);

  return (
    <div className="space-y-4 px-4 pb-28 pt-3">
      {/* Top KPI Strip */}
      <section className="grid grid-cols-3 gap-2.5">
        <div className="rounded-2xl border border-[#332E42] bg-[#1C1924] p-3 text-center">
          <div className="text-2xl font-bold text-[#FAF6F0]">{stats.totalPlays}</div>
          <div className="mt-0.5 text-[11px] font-medium text-[#A69EB5]">Total Plays</div>
        </div>
        <div className="rounded-2xl border border-[#332E42] bg-[#1C1924] p-3 text-center">
          <div className="text-2xl font-bold text-amber-300">{totalHours}h</div>
          <div className="mt-0.5 text-[11px] font-medium text-[#A69EB5]">Played</div>
        </div>
        <div className="rounded-2xl border border-[#332E42] bg-[#1C1924] p-3 text-center">
          <div className="text-2xl font-bold text-emerald-300">
            {stats.uniqueGamesPlayed}/{stats.totalGames}
          </div>
          <div className="mt-0.5 text-[11px] font-medium text-[#A69EB5]">Games Tried</div>
        </div>
      </section>

      {/* Head-to-Head Card */}
      <section className="rounded-3xl border border-[#332E42] bg-[#1C1924] p-4">
        <div className="flex items-center gap-2">
          <Swords className="h-4 w-4 text-amber-400" />
          <h2 className="text-sm font-bold text-[#FAF6F0]">Head-to-Head (Competitive)</h2>
        </div>

        {stats.competitive.total === 0 ? (
          <p className="mt-2 text-xs text-[#A69EB5]">No competitive plays logged yet.</p>
        ) : (
          <div className="mt-3">
            <div className="flex items-end justify-between">
              <div>
                <div className="text-xs font-medium text-amber-300">{settings.player1Name}</div>
                <div className="text-3xl font-bold text-[#FAF6F0]">
                  {stats.competitive.player1Wins}
                  <span className="ml-1 text-sm font-medium text-[#A69EB5]">
                    ({stats.competitive.player1Pct}%)
                  </span>
                </div>
              </div>
              {stats.competitive.ties > 0 && (
                <div className="pb-1 text-center text-xs text-[#A69EB5]">
                  {stats.competitive.ties} {stats.competitive.ties === 1 ? 'tie' : 'ties'}
                </div>
              )}
              <div className="text-right">
                <div className="text-xs font-medium text-rose-300">{settings.player2Name}</div>
                <div className="text-3xl font-bold text-[#FAF6F0]">
                  <span className="mr-1 text-sm font-medium text-[#A69EB5]">
                    ({stats.competitive.player2Pct}%)
                  </span>
                  {stats.competitive.player2Wins}
                </div>
              </div>
            </div>

            <div className="mt-3 flex h-3 w-full overflow-hidden rounded-full bg-[#262232]">
              <div
                className="bg-amber-400 transition-all"
                style={{ width: `${stats.competitive.player1Pct}%` }}
              />
              <div
                className="bg-rose-400 transition-all"
                style={{ width: `${stats.competitive.player2Pct}%` }}
              />
            </div>
          </div>
        )}
      </section>

      {/* Co-op Record Card */}
      <section className="rounded-3xl border border-[#332E42] bg-[#1C1924] p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Handshake className="h-4 w-4 text-emerald-400" />
            <h2 className="text-sm font-bold text-[#FAF6F0]">Co-op Record</h2>
          </div>
          {stats.coop.total > 0 && (
            <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-semibold text-emerald-300">
              {stats.coop.winPct}% Win Rate
            </span>
          )}
        </div>
        {stats.coop.total === 0 ? (
          <p className="mt-2 text-xs text-[#A69EB5]">No co-op plays logged yet.</p>
        ) : (
          <div className="mt-3 grid grid-cols-2 gap-2.5">
            <div className="rounded-2xl bg-emerald-500/10 p-3 text-center">
              <div className="text-2xl font-bold text-emerald-300">{stats.coop.wins}</div>
              <div className="text-[11px] font-medium text-emerald-200/80">Team Wins</div>
            </div>
            <div className="rounded-2xl bg-red-500/10 p-3 text-center">
              <div className="text-2xl font-bold text-red-300">{stats.coop.losses}</div>
              <div className="text-[11px] font-medium text-red-200/80">Team Losses</div>
            </div>
          </div>
        )}
      </section>

      {/* Per-Game Breakdown */}
      <section className="rounded-3xl border border-[#332E42] bg-[#1C1924] p-4">
        <h2 className="text-sm font-bold text-[#FAF6F0]">By Game</h2>
        {stats.byGame.length === 0 ? (
          <p className="mt-2 text-xs text-[#A69EB5]">Log a play to see game-by-game stats.</p>
        ) : (
          <div className="mt-3 divide-y divide-[#2B2638]">
            {stats.byGame.map((row) => (
              <div key={row.game.id} className="flex items-center justify-between gap-2 py-2.5">
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-semibold text-[#FAF6F0]">
                    {row.game.title}
                  </div>
                  <div className="mt-0.5 text-[11px] text-[#A69EB5]">
                    {row.playCount} {row.playCount === 1 ? 'play' : 'plays'}
                    {row.avgDuration ? ` · ~${row.avgDuration}m avg` : ''}
                    {row.lastPlayedDate ? ` · Last ${row.lastPlayedDate}` : ''}
                  </div>
                </div>
                <div className="shrink-0 text-right">
                  {row.game.mode === 'coop' ? (
                    <span className="rounded-lg bg-emerald-500/15 px-2 py-1 text-xs font-semibold text-emerald-300">
                      {row.coopWins}W–{row.coopLosses}L
                    </span>
                  ) : (
                    <span className="rounded-lg bg-[#262232] px-2 py-1 text-xs font-semibold text-[#FAF6F0]">
                      <span className="text-amber-300">{row.player1Wins}</span>
                      <span className="mx-1 text-[#7D748E]">–</span>
                      <span className="text-rose-300">{row.player2Wins}</span>
                      {row.ties > 0 && <span className="ml-1 text-[#A69EB5]">({row.ties}T)</span>}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Unplayed Shelf */}
      {stats.unplayedGames.length > 0 && (
        <section className="rounded-3xl border border-amber-500/25 bg-[#1C1924] p-4">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-amber-400" />
            <h2 className="text-sm font-bold text-[#FAF6F0]">
              Unplayed Shelf ({stats.unplayedGames.length})
            </h2>
          </div>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {stats.unplayedGames.map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => onLogGame(g.id)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#3E3850] bg-[#262232] px-3 py-1.5 text-xs font-medium text-[#FAF6F0] hover:border-amber-400/60"
              >
                <span>{g.title}</span>
                <span className="text-[10px] text-amber-300">+ Log</span>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
