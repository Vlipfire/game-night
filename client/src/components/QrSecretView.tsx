import { ArrowLeft, Check, Eye, EyeOff, Shield, Ticket } from 'lucide-react';
import { useState } from 'react';
import {
  decodeCodenamesQrHash,
  type AnyKeyCell,
} from '@shared/games/codenames';
import {
  decodeTtrTicketsHash,
  TTR_MAPS,
} from '@shared/games/ticketToRide';

interface QrSecretViewProps {
  hash: string;
  onExit: () => void;
}

function cellColorClass(cell: AnyKeyCell, crossed: boolean): string {
  if (crossed) {
    return 'bg-[#1f1c28] text-[#6d667d] border-[#332e42] line-through opacity-55';
  }
  switch (cell) {
    case 'R':
      return 'bg-red-600 text-white border-red-400';
    case 'B':
      return 'bg-blue-600 text-white border-blue-400';
    case 'G':
      return 'bg-emerald-600 text-white border-emerald-400';
    case 'X':
      return 'bg-zinc-950 text-amber-300 border-amber-400';
    default:
      return 'bg-[#d9ceb8] text-[#2a231c] border-[#bfb297]';
  }
}

export function QrSecretView({ hash, onExit }: QrSecretViewProps) {
  const [hidden, setHidden] = useState(false);
  const [crossed, setCrossed] = useState<Set<number>>(() => new Set());
  const [checkedTickets, setCheckedTickets] = useState<Set<string>>(() => new Set());

  const cn = decodeCodenamesQrHash(hash);
  const ttr = cn ? null : decodeTtrTicketsHash(hash);

  function toggleCross(idx: number) {
    setCrossed((prev) => {
      const next = new Set(prev);
      if (next.has(idx)) next.delete(idx);
      else next.add(idx);
      return next;
    });
  }

  function toggleTicket(id: string) {
    setCheckedTickets((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  if (cn) {
    const redCount = cn.cells.filter((c) => c === 'R').length;
    const blueCount = cn.cells.filter((c) => c === 'B').length;
    const greenCount = cn.cells.filter((c) => c === 'G').length;
    const assassinCount = cn.cells.filter((c) => c === 'X').length;

    return (
      <div className="safe-top safe-bottom flex min-h-screen flex-col bg-[#121016] px-3 py-4 text-[#FAF6F0]">
        <div className="mb-3 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onExit}
            className="inline-flex items-center gap-1 rounded-xl border border-[#332E42] bg-[#1C1924] px-3 py-1.5 text-xs font-semibold"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            App
          </button>
          <button
            type="button"
            onClick={() => setHidden((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500/20 px-3 py-1.5 text-xs font-semibold text-amber-200"
          >
            {hidden ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
            {hidden ? 'Show Key' : 'Hide Screen'}
          </button>
        </div>

        <div className="mb-3 rounded-2xl border border-[#332E42] bg-[#1C1924] p-3 text-center">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-300">
            <Shield className="h-3.5 w-3.5" />
            {cn.mode === 'classic'
              ? 'Codenames Spymaster Key'
              : cn.view === 'duet1'
                ? 'Codenames Duet — Player 1 Key'
                : 'Codenames Duet — Player 2 Key'}
          </div>
          <div className="mt-1.5 flex flex-wrap items-center justify-center gap-2 text-xs font-semibold">
            {cn.mode === 'classic' ? (
              <>
                <span className="rounded-lg bg-red-600/30 px-2 py-0.5 text-red-200">
                  Red: {redCount}{cn.startingTeam === 'red' ? ' (1st)' : ''}
                </span>
                <span className="rounded-lg bg-blue-600/30 px-2 py-0.5 text-blue-200">
                  Blue: {blueCount}{cn.startingTeam === 'blue' ? ' (1st)' : ''}
                </span>
                <span className="rounded-lg bg-zinc-900 px-2 py-0.5 text-amber-300">
                  Assassin: {assassinCount}
                </span>
              </>
            ) : (
              <>
                <span className="rounded-lg bg-emerald-600/30 px-2 py-0.5 text-emerald-200">
                  Your Green Agents: {greenCount}
                </span>
                <span className="rounded-lg bg-zinc-900 px-2 py-0.5 text-amber-300">
                  Assassins: {assassinCount}
                </span>
              </>
            )}
          </div>
        </div>

        {hidden ? (
          <button
            type="button"
            onClick={() => setHidden(false)}
            className="flex flex-1 flex-col items-center justify-center rounded-3xl border border-dashed border-amber-500/40 bg-[#1C1924] p-8 text-center"
          >
            <Eye className="mb-2 h-8 w-8 text-amber-400" />
            <div className="text-base font-bold text-[#FAF6F0]">Key Hidden</div>
            <div className="mt-1 text-xs text-[#A69EB5]">Tap to reveal your secret card</div>
          </button>
        ) : (
          <div className="grid grid-cols-5 gap-1.5">
            {cn.words.map((word, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => toggleCross(idx)}
                className={`flex min-h-[60px] flex-col items-center justify-center rounded-xl border p-1 text-center transition active:scale-95 ${cellColorClass(cn.cells[idx], crossed.has(idx))}`}
              >
                <span className="break-words text-[9.5px] font-extrabold leading-tight sm:text-[11px]">
                  {word}
                </span>
                {cn.cells[idx] === 'X' && !crossed.has(idx) && (
                  <span className="mt-0.5 text-[9px] font-bold text-amber-300">☠</span>
                )}
              </button>
            ))}
          </div>
        )}

        <p className="mt-4 text-center text-[11px] text-[#A69EB5]">
          Tap any word to cross it off as your team guesses it. Keep this screen secret!
        </p>
      </div>
    );
  }

  if (ttr) {
    const map = TTR_MAPS[ttr.edition];
    const cityName = (id: string) => map.cities.find((c) => c.id === id)?.name ?? id;
    return (
      <div className="safe-top safe-bottom flex min-h-screen flex-col bg-[#121016] px-4 py-4 text-[#FAF6F0]">
        <div className="mb-3 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onExit}
            className="inline-flex items-center gap-1 rounded-xl border border-[#332E42] bg-[#1C1924] px-3 py-1.5 text-xs font-semibold"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            App
          </button>
          <button
            type="button"
            onClick={() => setHidden((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500/20 px-3 py-1.5 text-xs font-semibold text-amber-200"
          >
            {hidden ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
            {hidden ? 'Show Tickets' : 'Hide Screen'}
          </button>
        </div>

        <div className="mb-4 rounded-2xl border border-amber-500/35 bg-[#1C1924] p-4 text-center">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-300">
            <Ticket className="h-4 w-4" />
            {map.title} — Secret Tickets
          </div>
          <div className="mt-1 text-sm text-[#D7CFE3]">
            Player {ttr.playerIndex + 1} · {ttr.tickets.length} Destination Tickets
          </div>
        </div>

        {hidden ? (
          <button
            type="button"
            onClick={() => setHidden(false)}
            className="flex flex-1 flex-col items-center justify-center rounded-3xl border border-dashed border-amber-500/40 bg-[#1C1924] p-8 text-center"
          >
            <Eye className="mb-2 h-8 w-8 text-amber-400" />
            <div className="text-base font-bold text-[#FAF6F0]">Tickets Hidden</div>
            <div className="mt-1 text-xs text-[#A69EB5]">Tap to view your secret routes</div>
          </button>
        ) : (
          <div className="space-y-2.5">
            {ttr.tickets.map((t) => {
              const done = checkedTickets.has(t.id);
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => toggleTicket(t.id)}
                  className={`flex w-full items-center justify-between rounded-2xl border p-4 text-left transition ${
                    done
                      ? 'border-emerald-500/40 bg-emerald-500/10'
                      : 'border-[#332E42] bg-[#1C1924]'
                  }`}
                >
                  <div>
                    <div className="text-base font-bold text-[#FAF6F0]">
                      {cityName(t.from)} → {cityName(t.to)}
                    </div>
                    <div className="text-xs text-[#A69EB5]">
                      {done ? 'Marked complete' : 'Tap to check off when connected'}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="rounded-xl bg-amber-500/20 px-2.5 py-1 text-sm font-bold text-amber-300">
                      +{t.points}
                    </span>
                    {done && <Check className="h-5 w-5 text-emerald-400" />}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#121016] p-6 text-center text-[#FAF6F0]">
      <p className="text-sm text-[#A69EB5]">That secret card link is invalid or incomplete.</p>
      <button
        type="button"
        onClick={onExit}
        className="mt-4 rounded-xl bg-amber-500 px-4 py-2 text-xs font-bold text-[#14111A]"
      >
        Open Game Night
      </button>
    </div>
  );
}
