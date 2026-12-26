import { Check } from 'lucide-react';
import type { ResourceType } from '@shared/games/islandSettlers';
import type { TycoonCard, TycoonTileDef } from '@shared/games/propertyTycoon';
import type { TtrColor } from '@shared/games/ticketToRide';

/* ───────────────────── TICKET TO RIDE CARDS ───────────────────── */

const TRAIN_PALETTE: Record<
  TtrColor,
  { bg: string; stripe: string; border: string; text: string; label: string; carFill: string; wheel: string }
> = {
  red: { bg: 'linear-gradient(135deg,#dc2626,#7f1d1d)', stripe: '#fecaca', border: '#fca5a5', text: '#fff', label: 'Boxcar', carFill: '#ef4444', wheel: '#1f2937' },
  orange: { bg: 'linear-gradient(135deg,#f97316,#9a3412)', stripe: '#fed7aa', border: '#fdba74', text: '#fff', label: 'Passenger', carFill: '#fb923c', wheel: '#1f2937' },
  yellow: { bg: 'linear-gradient(135deg,#facc15,#a16207)', stripe: '#fef9c3', border: '#fde047', text: '#1c1917', label: 'Reefer', carFill: '#eab308', wheel: '#1c1917' },
  green: { bg: 'linear-gradient(135deg,#16a34a,#14532d)', stripe: '#bbf7d0', border: '#86efac', text: '#fff', label: 'Caboose', carFill: '#22c55e', wheel: '#1f2937' },
  blue: { bg: 'linear-gradient(135deg,#2563eb,#1e3a8a)', stripe: '#bfdbfe', border: '#93c5fd', text: '#fff', label: 'Tanker', carFill: '#3b82f6', wheel: '#1f2937' },
  purple: { bg: 'linear-gradient(135deg,#9333ea,#581c87)', stripe: '#e9d5ff', border: '#d8b4fe', text: '#fff', label: 'Freight', carFill: '#a855f7', wheel: '#1f2937' },
  white: { bg: 'linear-gradient(135deg,#f8fafc,#cbd5e1)', stripe: '#64748b', border: '#e2e8f0', text: '#0f172a', label: 'Hopper', carFill: '#e2e8f0', wheel: '#334155' },
  black: { bg: 'linear-gradient(135deg,#3f3f46,#09090b)', stripe: '#d4a351', border: '#71717a', text: '#faf6f0', label: 'Coal', carFill: '#27272a', wheel: '#d4a351' },
  wild: { bg: 'linear-gradient(135deg,#f59e0b,#ec4899,#3b82f6,#10b981)', stripe: '#fef08a', border: '#fde047', text: '#fff', label: 'Loco', carFill: '#1c1917', wheel: '#fbbf24' },
};

export function TrainCard({
  color,
  count,
  disabled,
  compact,
  onClick,
}: {
  color: TtrColor;
  count?: number;
  disabled?: boolean;
  compact?: boolean;
  onClick?: () => void;
}) {
  const p = TRAIN_PALETTE[color];
  const content = (
    <div
      style={{ background: p.bg, borderColor: p.border, color: p.text }}
      className={`relative overflow-hidden rounded-xl border-2 shadow-md transition ${
        compact ? 'px-1.5 py-1' : 'px-2 py-1.5'
      } ${disabled ? 'opacity-30 grayscale-[40%]' : onClick ? 'active:scale-95 hover:brightness-110' : ''}`}
    >
      {/* Inner hairline parchment border + subtle diagonal gloss sheen */}
      <div className="pointer-events-none absolute inset-[2px] rounded-[8px] border border-white/25" />
      <div className="pointer-events-none absolute -left-4 -top-6 h-12 w-24 -rotate-12 bg-white/15" />

      <div className="relative flex flex-col items-center">
        <svg viewBox="0 0 64 28" className={compact ? 'h-4 w-9' : 'h-5 w-11'} aria-hidden>
          {color === 'wild' ? (
            <>
              <rect x="6" y="10" width="38" height="11" rx="2" fill={p.carFill} stroke="#fde047" strokeWidth="1.5" />
              <rect x="38" y="4" width="14" height="17" rx="1.5" fill={p.carFill} stroke="#fde047" strokeWidth="1.5" />
              <rect x="11" y="3" width="7" height="8" rx="1" fill="#fde047" />
              <polygon points="4,21 6,15 6,21" fill="#fde047" />
              <circle cx="15" cy="23" r="3.5" fill={p.wheel} />
              <circle cx="28" cy="23" r="3.5" fill={p.wheel} />
              <circle cx="44" cy="23" r="3.5" fill={p.wheel} />
            </>
          ) : (
            <>
              <rect x="6" y="6" width="52" height="14" rx="2.5" fill={p.carFill} stroke="rgba(255,255,255,0.65)" strokeWidth="1.5" />
              <rect x="9" y="11" width="46" height="3" fill={p.stripe} opacity="0.85" />
              <line x1="20" y1="6" x2="20" y2="20" stroke="rgba(0,0,0,0.2)" strokeWidth="1.5" />
              <line x1="44" y1="6" x2="44" y2="20" stroke="rgba(0,0,0,0.2)" strokeWidth="1.5" />
              <circle cx="17" cy="23" r="3.5" fill={p.wheel} />
              <circle cx="47" cy="23" r="3.5" fill={p.wheel} />
            </>
          )}
        </svg>
        <div className="mt-0.5 flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wide">
          <span>{color === 'wild' ? 'Wild' : color.slice(0, 3)}</span>
          {count !== undefined && (
            <span className="rounded bg-black/35 px-1 text-[10px] leading-tight text-white">
              ×{count}
            </span>
          )}
        </div>
      </div>
    </div>
  );

  if (onClick) {
    return (
      <button type="button" disabled={disabled} onClick={onClick} className="w-full text-left">
        {content}
      </button>
    );
  }
  return content;
}

export function DestinationTicketCard({
  fromName,
  toName,
  points,
  completed,
  selected,
  compact,
  notchBg = '#1C1924',
  onClick,
}: {
  fromName: string;
  toName: string;
  points: number;
  completed?: boolean;
  selected?: boolean;
  compact?: boolean;
  notchBg?: string;
  onClick?: () => void;
}) {
  const inner = (
    <div
      className={`relative flex items-center justify-between overflow-hidden rounded-xl border-2 transition ${
        compact ? 'px-2.5 py-1.5' : 'px-3.5 py-2.5'
      } ${
        completed
          ? 'border-emerald-400 bg-gradient-to-r from-[#e7f8ee] to-[#d0f0dc] text-[#0f3321]'
          : selected
            ? 'border-amber-400 bg-gradient-to-r from-[#fff6df] to-[#f9e4b4] text-[#2a1d0f]'
            : 'border-[#bfa87e] bg-gradient-to-r from-[#faf3e3] to-[#ebd9b8] text-[#261c12]'
      } shadow-sm`}
    >
      {/* Ticket side notches blended dynamically to parent surface */}
      <span
        style={{ backgroundColor: notchBg }}
        className="pointer-events-none absolute -left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 rounded-full"
      />
      <span
        style={{ backgroundColor: notchBg }}
        className="pointer-events-none absolute -right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 rounded-full"
      />

      <div className="min-w-0 flex-1 pl-1">
        <div className={`truncate font-serif font-black ${compact ? 'text-[11px]' : 'text-sm'}`}>
          {fromName} <span className="text-[#8b5e34]">──▶</span> {toName}
        </div>
        <div className="text-[9px] font-bold uppercase tracking-wider opacity-70">
          {completed ? '✓ Route Complete' : 'Destination Ticket'}
        </div>
      </div>

      <div
        className={`ml-2 flex shrink-0 items-center justify-center rounded-full border-2 font-serif font-black ${
          compact ? 'h-7 w-7 text-xs' : 'h-9 w-9 text-sm'
        } ${
          completed
            ? 'border-emerald-700 bg-emerald-600 text-white'
            : 'border-[#7c2d12] bg-[#b91c1c] text-[#fef3c7]'
        }`}
      >
        {completed ? <Check className="h-3.5 w-3.5" /> : points}
      </div>
    </div>
  );

  if (onClick) {
    return (
      <button type="button" onClick={onClick} className="w-full text-left active:scale-[0.99]">
        {inner}
      </button>
    );
  }
  return inner;
}

/* ───────────────────── MONOPOLY TITLE DEED & CARDS ───────────────────── */

export function TitleDeedCard({
  def,
  ownerName,
  mortgaged,
  houses,
}: {
  def: TycoonTileDef;
  ownerName?: string | null;
  mortgaged?: boolean;
  houses?: number;
}) {
  return (
    <div className="relative mx-auto w-full max-w-[260px] overflow-hidden rounded-2xl border-2 border-[#2d241b] bg-[#faf4e4] p-2 text-[#1f1913] shadow-xl">
      <div className="rounded-xl border border-[#2d241b]/40 p-2.5">
        {def.colorHex ? (
          <div
            style={{ backgroundColor: def.colorHex }}
            className="mb-2.5 rounded-lg border-2 border-[#2d241b] px-2 py-2 text-center text-white shadow-inner"
          >
            <div className="text-[9px] font-bold uppercase tracking-[0.22em] opacity-90">
              Title Deed
            </div>
            <div className="font-serif text-base font-black leading-tight drop-shadow">
              {def.name}
            </div>
          </div>
        ) : (
          <div className="mb-2.5 rounded-lg border-2 border-[#2d241b] bg-[#e9dec4] px-2 py-2 text-center">
            <div className="text-[9px] font-bold uppercase tracking-[0.2em] text-[#6b5944]">
              {def.kind === 'railroad' ? 'Railroad' : def.kind === 'utility' ? 'Utility' : 'Space'}
            </div>
            <div className="font-serif text-base font-black text-[#1f1913]">{def.name}</div>
          </div>
        )}

        {def.rents && (
          <div className="space-y-1 text-[11px]">
            <div className="flex justify-between border-b border-[#2d241b]/15 pb-0.5 font-bold">
              <span>Rent</span>
              <span>${def.rents[0]}</span>
            </div>
            <div className="flex justify-between text-[10px] italic text-[#5c4a36]">
              <span>With Full Color Set</span>
              <span>${def.rents[0] * 2}</span>
            </div>
            <div className="grid grid-cols-2 gap-x-3 gap-y-0.5 pt-1 text-[11px]">
              <span className="flex justify-between"><span>1 House</span><strong>${def.rents[1]}</strong></span>
              <span className="flex justify-between"><span>3 Houses</span><strong>${def.rents[3]}</strong></span>
              <span className="flex justify-between"><span>2 Houses</span><strong>${def.rents[2]}</strong></span>
              <span className="flex justify-between"><span>4 Houses</span><strong>${def.rents[4]}</strong></span>
            </div>
            <div className="flex justify-between border-t border-[#2d241b]/20 pt-1 text-xs font-black text-[#b91c1c]">
              <span>WITH HOTEL</span>
              <span>${def.rents[5]}</span>
            </div>
            <div className="mt-1.5 flex justify-between border-t border-[#2d241b]/15 pt-1 text-[10px] text-[#4a3c2c]">
              <span>Houses: ${def.houseCost} ea.</span>
              <span>Mortgage: ${def.mortgageValue}</span>
            </div>
          </div>
        )}

        {def.kind === 'railroad' && (
          <div className="space-y-1 text-[11px]">
            <div className="flex justify-between"><span>If 1 RR owned</span><strong>$25</strong></div>
            <div className="flex justify-between"><span>If 2 RRs owned</span><strong>$50</strong></div>
            <div className="flex justify-between"><span>If 3 RRs owned</span><strong>$100</strong></div>
            <div className="flex justify-between"><span>If 4 RRs owned</span><strong>$200</strong></div>
            <div className="mt-1 border-t border-[#2d241b]/15 pt-1 text-center text-[10px] text-[#4a3c2c]">
              Mortgage Value: ${def.mortgageValue}
            </div>
          </div>
        )}

        {def.kind === 'utility' && (
          <div className="space-y-1.5 text-[11px]">
            <p>If 1 Utility owned, rent is <strong>4×</strong> dice roll.</p>
            <p>If both Utilities owned, rent is <strong>10×</strong> dice roll.</p>
            <div className="border-t border-[#2d241b]/15 pt-1 text-center text-[10px] text-[#4a3c2c]">
              Mortgage Value: ${def.mortgageValue}
            </div>
          </div>
        )}

        {def.price && (
          <div className="mt-2 flex items-center justify-between rounded-lg bg-[#2d241b]/8 px-2 py-1 text-[10px] font-bold">
            <span>Price: ${def.price}</span>
            {ownerName ? (
              <span className="text-[#92400e]">
                {ownerName}
                {houses ? ` · ${houses === 5 ? 'Hotel' : `${houses}H`}` : ''}
              </span>
            ) : (
              <span className="text-emerald-800">Unowned</span>
            )}
          </div>
        )}
      </div>

      {mortgaged && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/25">
          <span className="-rotate-12 rounded-lg border-4 border-red-700 bg-[#faf4e4]/90 px-3 py-1 font-serif text-lg font-black tracking-widest text-red-700 shadow">
            MORTGAGED
          </span>
        </div>
      )}
    </div>
  );
}

export function ChanceChestBanner({ card }: { card: TycoonCard }) {
  const isChance = card.deck === 'chance';
  return (
    <div
      className={`relative overflow-hidden rounded-2xl border-2 p-2.5 shadow-md ${
        isChance
          ? 'border-orange-700 bg-gradient-to-br from-[#ffedd5] to-[#fdba74] text-[#431407]'
          : 'border-sky-700 bg-gradient-to-br from-[#e0f2fe] to-[#7dd3fc] text-[#082f49]'
      }`}
    >
      <div className="flex items-start gap-2.5">
        <div
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border font-serif text-2xl font-black ${
            isChance
              ? 'border-orange-700/40 bg-orange-500/25 text-orange-800'
              : 'border-sky-700/40 bg-sky-500/25 text-sky-800'
          }`}
        >
          {isChance ? '?' : '★'}
        </div>
        <div className="min-w-0 flex-1">
          <div className="font-serif text-[10px] font-black uppercase tracking-[0.18em] opacity-80">
            {isChance ? 'Chance' : 'Community Chest'}
          </div>
          <div className="text-xs font-semibold leading-snug">{card.text}</div>
        </div>
      </div>
    </div>
  );
}

/* ───────────────────── SETTLERS RESOURCE CARDS ───────────────────── */

const RES_STYLE: Record<ResourceType, { bg: string; border: string; label: string; icon: React.ReactNode }> = {
  wood: {
    bg: 'linear-gradient(160deg,#166534,#052e16)',
    border: '#4ade80',
    label: 'Wood',
    icon: (
      <svg viewBox="0 0 32 32" className="h-5 w-5" aria-hidden>
        <polygon points="16,3 6,16 11,16 5,25 27,25 21,16 26,16" fill="#86efac" />
        <rect x="14" y="25" width="4" height="5" fill="#78350f" />
      </svg>
    ),
  },
  brick: {
    bg: 'linear-gradient(160deg,#c2410c,#431407)',
    border: '#fb923c',
    label: 'Brick',
    icon: (
      <svg viewBox="0 0 32 32" className="h-5 w-5" aria-hidden>
        <rect x="4" y="8" width="11" height="6" rx="1" fill="#fdba74" />
        <rect x="17" y="8" width="11" height="6" rx="1" fill="#fed7aa" />
        <rect x="9" y="16" width="14" height="6" rx="1" fill="#fb923c" />
        <rect x="4" y="24" width="11" height="5" rx="1" fill="#fed7aa" />
        <rect x="17" y="24" width="11" height="5" rx="1" fill="#fdba74" />
      </svg>
    ),
  },
  sheep: {
    bg: 'linear-gradient(160deg,#65a30d,#1a2e05)',
    border: '#bef264',
    label: 'Sheep',
    icon: (
      <svg viewBox="0 0 32 32" className="h-5 w-5" aria-hidden>
        <circle cx="13" cy="16" r="6" fill="#f8fafc" />
        <circle cx="19" cy="15" r="5.5" fill="#f1f5f9" />
        <circle cx="22" cy="18" r="4.5" fill="#f8fafc" />
        <circle cx="10" cy="19" r="4" fill="#e2e8f0" />
        <ellipse cx="8" cy="15" rx="3.2" ry="2.4" fill="#27272a" />
        <rect x="11" y="22" width="2" height="5" fill="#27272a" />
        <rect x="19" y="22" width="2" height="5" fill="#27272a" />
      </svg>
    ),
  },
  wheat: {
    bg: 'linear-gradient(160deg,#ca8a04,#422006)',
    border: '#fde047',
    label: 'Wheat',
    icon: (
      <svg viewBox="0 0 32 32" className="h-5 w-5" aria-hidden>
        <line x1="16" y1="28" x2="16" y2="5" stroke="#fef08a" strokeWidth="2.5" strokeLinecap="round" />
        <ellipse cx="12" cy="10" rx="4" ry="2" transform="rotate(-35 12 10)" fill="#fef08a" />
        <ellipse cx="20" cy="10" rx="4" ry="2" transform="rotate(35 20 10)" fill="#fde047" />
        <ellipse cx="11" cy="16" rx="4.5" ry="2" transform="rotate(-35 11 16)" fill="#fde047" />
        <ellipse cx="21" cy="16" rx="4.5" ry="2" transform="rotate(35 21 16)" fill="#fef08a" />
      </svg>
    ),
  },
  ore: {
    bg: 'linear-gradient(160deg,#475569,#0f172a)',
    border: '#cbd5e1',
    label: 'Ore',
    icon: (
      <svg viewBox="0 0 32 32" className="h-5 w-5" aria-hidden>
        <polygon points="16,4 5,25 27,25" fill="#94a3b8" />
        <polygon points="16,4 11,14 16,12 21,14" fill="#f8fafc" />
        <polygon points="16,12 21,14 27,25 16,25" fill="#64748b" />
      </svg>
    ),
  },
};

export function SettlersResourceCard({ resource, count }: { resource: ResourceType; count: number }) {
  const s = RES_STYLE[resource];
  return (
    <div
      style={{ background: s.bg, borderColor: s.border }}
      className="relative flex flex-col items-center rounded-xl border-2 px-1 py-1.5 shadow-md"
    >
      <div className="pointer-events-none absolute inset-[2px] rounded-[7px] border border-white/20" />
      {s.icon}
      <span className="mt-0.5 text-[15px] font-black leading-none text-white">{count}</span>
      <span className="text-[8.5px] font-bold uppercase tracking-wide text-white/75">{s.label}</span>
    </div>
  );
}

/* ───────────────────── ARCADE GALLERY ILLUSTRATIONS ───────────────────── */

export function ArcadeCardArt({ gameId }: { gameId: string }) {
  if (gameId === 'tycoon') {
    return (
      <svg viewBox="0 0 120 90" className="h-24 w-32 opacity-30 transition duration-300 group-hover:scale-110 group-hover:opacity-50" aria-hidden>
        <rect x="18" y="34" width="38" height="34" rx="3" fill="#22c55e" stroke="#fef08a" strokeWidth="2" />
        <polygon points="12,36 37,16 62,36" fill="#15803d" stroke="#fef08a" strokeWidth="2" />
        <rect x="58" y="20" width="46" height="48" rx="4" fill="#dc2626" stroke="#fef08a" strokeWidth="2" />
        <rect x="64" y="28" width="10" height="10" fill="#fef08a" opacity="0.85" />
        <rect x="86" y="28" width="10" height="10" fill="#fef08a" opacity="0.85" />
        <rect x="64" y="44" width="10" height="10" fill="#fef08a" opacity="0.85" />
        <rect x="86" y="44" width="10" height="10" fill="#fef08a" opacity="0.85" />
        <text x="81" y="82" textAnchor="middle" fontSize="14" fontWeight="900" fill="#fde047">HOTEL</text>
      </svg>
    );
  }
  if (gameId === 'codenames') {
    return (
      <svg viewBox="0 0 120 90" className="h-24 w-32 opacity-30 transition duration-300 group-hover:scale-110 group-hover:opacity-50" aria-hidden>
        <g transform="rotate(-10 42 48)">
          <rect x="14" y="20" width="54" height="38" rx="5" fill="#dc2626" stroke="#fecaca" strokeWidth="2" />
          <text x="41" y="43" textAnchor="middle" fontSize="10" fontWeight="900" fill="#fff">AGENT</text>
        </g>
        <g transform="rotate(8 78 52)">
          <rect x="50" y="30" width="56" height="38" rx="5" fill="#18181b" stroke="#f59e0b" strokeWidth="2.5" />
          <text x="78" y="54" textAnchor="middle" fontSize="18" fontWeight="900" fill="#fbbf24">☠</text>
        </g>
      </svg>
    );
  }
  if (gameId === 'ttr') {
    return (
      <svg viewBox="0 0 120 90" className="h-24 w-32 opacity-30 transition duration-300 group-hover:scale-110 group-hover:opacity-50" aria-hidden>
        <line x1="8" y1="72" x2="112" y2="72" stroke="#d4a351" strokeWidth="4" strokeDasharray="8 6" />
        <rect x="18" y="36" width="56" height="24" rx="4" fill="#f59e0b" stroke="#fef3c7" strokeWidth="2" />
        <rect x="68" y="22" width="26" height="38" rx="3" fill="#b45309" stroke="#fef3c7" strokeWidth="2" />
        <rect x="26" y="20" width="12" height="18" rx="2" fill="#27272a" />
        <circle cx="28" cy="14" r="5" fill="#f8fafc" opacity="0.6" />
        <circle cx="40" cy="10" r="6.5" fill="#f8fafc" opacity="0.4" />
        <circle cx="30" cy="64" r="7" fill="#18181b" stroke="#fde047" strokeWidth="2" />
        <circle cx="52" cy="64" r="7" fill="#18181b" stroke="#fde047" strokeWidth="2" />
        <circle cx="80" cy="64" r="7" fill="#18181b" stroke="#fde047" strokeWidth="2" />
      </svg>
    );
  }
  if (gameId === 'settlers') {
    return (
      <svg viewBox="0 0 120 90" className="h-24 w-32 opacity-30 transition duration-300 group-hover:scale-110 group-hover:opacity-50" aria-hidden>
        <polygon points="36,12 58,24 58,48 36,60 14,48 14,24" fill="#166534" stroke="#86efac" strokeWidth="2" />
        <polygon points="82,12 104,24 104,48 82,60 60,48 60,24" fill="#ca8a04" stroke="#fde047" strokeWidth="2" />
        <polygon points="59,42 81,54 81,78 59,88 37,78 37,54" fill="#b45309" stroke="#fdba74" strokeWidth="2" />
      </svg>
    );
  }
  if (gameId === 'connect4') {
    return (
      <svg viewBox="0 0 120 90" className="h-24 w-32 opacity-30 transition duration-300 group-hover:scale-110 group-hover:opacity-50" aria-hidden>
        <rect x="18" y="14" width="84" height="64" rx="8" fill="#1d4ed8" stroke="#93c5fd" strokeWidth="2.5" />
        {[34, 52, 70, 88].map((cx, i) => (
          <g key={cx}>
            <circle cx={cx} cy={32} r="6.5" fill={i === 1 ? '#fb7185' : '#0f172a'} />
            <circle cx={cx} cy={48} r="6.5" fill={i === 2 ? '#fbbf24' : i === 0 ? '#fb7185' : '#0f172a'} />
            <circle cx={cx} cy={64} r="6.5" fill={i === 0 || i === 1 || i === 3 ? '#fbbf24' : '#fb7185'} />
          </g>
        ))}
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 120 90" className="h-24 w-32 opacity-30 transition duration-300 group-hover:scale-110 group-hover:opacity-50" aria-hidden>
      <line x1="26" y1="78" x2="48" y2="14" stroke="#f59e0b" strokeWidth="5" strokeLinecap="round" />
      <line x1="42" y1="78" x2="64" y2="14" stroke="#f59e0b" strokeWidth="5" strokeLinecap="round" />
      {[28, 42, 56, 70].map((y, idx) => (
        <line key={y} x1={48 - idx * 6.5} y1={y} x2={64 - idx * 6.5} y2={y} stroke="#fde68a" strokeWidth="4" />
      ))}
      <path d="M 78 16 C 102 28, 62 52, 92 78" fill="none" stroke="#fb7185" strokeWidth="10" strokeLinecap="round" />
    </svg>
  );
}
