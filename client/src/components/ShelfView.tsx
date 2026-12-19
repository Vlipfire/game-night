import {
  Clock,
  ExternalLink,
  Handshake,
  Pencil,
  Plus,
  Search,
  Swords,
  Trash2,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { getGameTotalTime } from '@shared/picker';
import type { Game, PlayLog } from '@shared/types';
import { GameFormModal } from './GameFormModal';

interface ShelfViewProps {
  games: Game[];
  plays: PlayLog[];
  onSaveGame: (input: Omit<Game, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }) => Promise<void>;
  onDeleteGame: (id: string) => Promise<void>;
  onLogGame: (gameId: string) => void;
}

export function ShelfView({
  games,
  plays,
  onSaveGame,
  onDeleteGame,
  onLogGame,
}: ShelfViewProps) {
  const [query, setQuery] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingGame, setEditingGame] = useState<Game | null>(null);

  const playCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of plays) {
      map.set(p.gameId, (map.get(p.gameId) ?? 0) + 1);
    }
    return map;
  }, [plays]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return games;
    return games.filter(
      (g) =>
        g.title.toLowerCase().includes(q) ||
        g.notes.toLowerCase().includes(q) ||
        g.moodTags.some((t) => t.toLowerCase().includes(q)) ||
        g.weight.toLowerCase().includes(q),
    );
  }, [games, query]);

  return (
    <div className="space-y-3.5 px-4 pb-28 pt-3">
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8E869E]" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search shelf or tags…"
            className="w-full rounded-xl border border-[#332E42] bg-[#1C1924] py-2.5 pl-9 pr-3 text-sm text-[#FAF6F0] placeholder:text-[#7D748E] focus:border-amber-400 focus:outline-none"
          />
        </div>
        <button
          type="button"
          onClick={() => {
            setEditingGame(null);
            setModalOpen(true);
          }}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-amber-500 px-3.5 py-2.5 text-sm font-bold text-[#14111A]"
        >
          <Plus className="h-4 w-4" />
          Add
        </button>
      </div>

      <div className="px-1 text-xs font-semibold uppercase tracking-wider text-[#A69EB5]">
        {filtered.length} {filtered.length === 1 ? 'Game' : 'Games'} on Shelf
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-[#332E42] bg-[#1C1924] p-6 text-center text-sm text-[#A69EB5]">
          No games found.
        </div>
      ) : (
        <div className="space-y-2.5">
          {filtered.map((game) => {
            const { totalMin, totalMax } = getGameTotalTime(game);
            const count = playCounts.get(game.id) ?? 0;
            return (
              <div
                key={game.id}
                className="rounded-2xl border border-[#332E42] bg-[#1C1924] p-3.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <h3 className="truncate text-base font-bold text-[#FAF6F0]">{game.title}</h3>
                      {game.bggUrl && (
                        <a
                          href={game.bggUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`Open ${game.title} on BoardGameGeek`}
                          className="shrink-0 text-[#A69EB5] hover:text-amber-300"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      )}
                    </div>

                    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-[#C8C0D6]">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3 w-3 text-amber-400" />
                        {game.minPlaytime}–{game.maxPlaytime}m + {game.setupTime}m setup
                        <span className="text-[#8E869E]">({totalMin}–{totalMax}m)</span>
                      </span>
                    </div>

                    <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px]">
                      <span className="rounded-md bg-[#262232] px-2 py-0.5 font-medium text-[#E8E0F2]">
                        {game.weight}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-medium ${
                          game.mode === 'coop'
                            ? 'bg-emerald-500/15 text-emerald-300'
                            : 'bg-rose-500/15 text-rose-300'
                        }`}
                      >
                        {game.mode === 'coop' ? (
                          <>
                            <Handshake className="h-3 w-3" /> Co-op
                          </>
                        ) : (
                          <>
                            <Swords className="h-3 w-3" /> Competitive
                          </>
                        )}
                      </span>
                      <span className="rounded-md bg-[#262232] px-2 py-0.5 text-[#A69EB5]">
                        {count} {count === 1 ? 'play' : 'plays'}
                      </span>
                    </div>

                    {game.moodTags.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1">
                        {game.moodTags.map((tag) => (
                          <span
                            key={tag}
                            className="rounded-md border border-[#332E42] px-1.5 py-0.5 text-[10px] capitalize text-[#A69EB5]"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    )}

                    {game.notes && (
                      <p className="mt-2 text-xs leading-relaxed text-[#A69EB5]">{game.notes}</p>
                    )}
                  </div>
                </div>

                <div className="mt-3 flex items-center justify-between border-t border-[#2B2638] pt-2.5">
                  <button
                    type="button"
                    onClick={() => onLogGame(game.id)}
                    className="rounded-lg bg-amber-500/15 px-3 py-1.5 text-xs font-semibold text-amber-300 hover:bg-amber-500/25"
                  >
                    + Log play
                  </button>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingGame(game);
                        setModalOpen(true);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-[#C8C0D6] hover:bg-white/10"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (window.confirm(`Delete "${game.title}" and its play logs?`)) {
                          void onDeleteGame(game.id);
                        }
                      }}
                      className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-[#A69EB5] hover:bg-red-500/15 hover:text-red-300"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <GameFormModal
        open={modalOpen}
        editingGame={editingGame}
        onClose={() => setModalOpen(false)}
        onSave={onSaveGame}
      />
    </div>
  );
}
