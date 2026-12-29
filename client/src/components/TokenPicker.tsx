import { useEffect, useState } from 'react';
import { PLAYER_PALETTE } from '@shared/games/players';
import type { TycoonTheme } from '../games3d/gameThemes';
import { THEME_TOKENS, chooseToken, renderTokenThumbs, tokenLabel, type TokenId } from '../games3d/tycoonTokens';

/** Pick a playing piece for each player from the current theme's set. */
export default function TokenPicker({
  theme,
  names,
  value,
  onChange,
}: {
  theme: TycoonTheme;
  names: string[];
  value: TokenId[] | null;
  onChange: (tokens: TokenId[]) => void;
}) {
  const set = THEME_TOKENS[theme];
  const tokens = value ?? set.slice(0, 4);
  const [active, setActive] = useState(0);
  const player = Math.min(active, names.length - 1);
  const color = PLAYER_PALETTE[player].colorHex;
  const [thumbs, setThumbs] = useState<Record<string, string>>({});

  useEffect(() => {
    // After paint, so the setup screen opens at once.
    const t = window.setTimeout(() => setThumbs(renderTokenThumbs(set, color)), 30);
    return () => window.clearTimeout(t);
  }, [set, color]);

  return (
    <div>
      <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#A69EB5]">Playing Pieces</div>
      <div className="mb-2 flex gap-1.5">
        {names.map((name, i) => (
          <button
            key={i}
            type="button"
            aria-pressed={i === player}
            onClick={() => setActive(i)}
            className={`min-w-0 flex-1 rounded-xl border px-2 py-1.5 text-left ${
              i === player ? 'border-amber-400 bg-amber-500/20' : 'border-[#332E42] bg-[#262232]'
            }`}
          >
            <span className="flex items-center gap-1.5 text-xs font-bold text-[#FAF6F0]">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: PLAYER_PALETTE[i].colorHex }} />
              <span className="truncate">{name}</span>
            </span>
            <span className="block truncate text-[10.5px] text-[#C8C0D6]">{tokenLabel(tokens[i])}</span>
          </button>
        ))}
      </div>
      <div className="grid grid-cols-6 gap-1.5">
        {set.map((id) => {
          const holder = tokens.slice(0, names.length).indexOf(id);
          return (
            <button
              key={id}
              type="button"
              title={tokenLabel(id)}
              aria-label={`${tokenLabel(id)}${holder >= 0 ? `, taken by ${names[holder]}` : ''}`}
              aria-pressed={holder === player}
              onClick={() => onChange(chooseToken(tokens, player, id))}
              className={`relative aspect-square rounded-xl border bg-gradient-to-b from-[#3a3348] to-[#1c1924] ${
                holder === player ? 'border-amber-400 ring-1 ring-amber-400' : 'border-[#332E42]'
              }`}
            >
              {thumbs[id] && <img src={thumbs[id]} alt="" className="h-full w-full object-contain" />}
              {holder >= 0 && holder !== player && (
                <span
                  className="absolute right-1 top-1 h-2.5 w-2.5 rounded-full border border-black/50"
                  style={{ background: PLAYER_PALETTE[holder].colorHex }}
                />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
