import { X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { Game, GameMode, GameWeight } from '@shared/types';

interface GameFormModalProps {
  open: boolean;
  editingGame: Game | null;
  onClose: () => void;
  onSave: (input: Omit<Game, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }) => Promise<void>;
}

export function GameFormModal({ open, editingGame, onClose, onSave }: GameFormModalProps) {
  const [title, setTitle] = useState('');
  const [minPlaytime, setMinPlaytime] = useState('20');
  const [maxPlaytime, setMaxPlaytime] = useState('35');
  const [setupTime, setSetupTime] = useState('5');
  const [weight, setWeight] = useState<GameWeight>('Light');
  const [mode, setMode] = useState<GameMode>('competitive');
  const [moodTagsText, setMoodTagsText] = useState('');
  const [bggUrl, setBggUrl] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (editingGame) {
      setTitle(editingGame.title);
      setMinPlaytime(String(editingGame.minPlaytime));
      setMaxPlaytime(String(editingGame.maxPlaytime));
      setSetupTime(String(editingGame.setupTime));
      setWeight(editingGame.weight);
      setMode(editingGame.mode);
      setMoodTagsText(editingGame.moodTags.join(', '));
      setBggUrl(editingGame.bggUrl);
      setNotes(editingGame.notes);
    } else {
      setTitle('');
      setMinPlaytime('20');
      setMaxPlaytime('35');
      setSetupTime('5');
      setWeight('Light');
      setMode('competitive');
      setMoodTagsText('');
      setBggUrl('');
      setNotes('');
    }
  }, [open, editingGame]);

  if (!open) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    try {
      const minP = Math.max(1, Math.round(Number(minPlaytime) || 20));
      const maxP = Math.max(minP, Math.round(Number(maxPlaytime) || minP));
      const setup = Math.max(0, Math.round(Number(setupTime) || 0));
      const moodTags = [
        ...new Set(
          moodTagsText
            .split(',')
            .map((t) => t.trim().toLowerCase())
            .filter(Boolean),
        ),
      ];
      await onSave({
        ...(editingGame ? { id: editingGame.id } : {}),
        title: title.trim(),
        minPlaytime: minP,
        maxPlaytime: maxP,
        setupTime: setup,
        weight,
        mode,
        moodTags,
        bggUrl: bggUrl.trim(),
        notes: notes.trim(),
      });
      onClose();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-0 sm:items-center sm:p-4">
      <div className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-t-3xl border border-[#332E42] bg-[#1C1924] p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl sm:rounded-3xl animate-pop-in">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold text-[#FAF6F0]">
            {editingGame ? 'Edit Game' : 'Add Game'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#A69EB5] hover:bg-white/10"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label className="mb-1 block text-xs font-medium text-[#A69EB5]">Title *</label>
            <input
              type="text"
              required
              placeholder="e.g., Patchwork"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-xl border border-[#332E42] bg-[#262232] px-3 py-2.5 text-sm text-[#FAF6F0] focus:border-amber-400 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-[#A69EB5]">Min (m)</label>
              <input
                type="number"
                min="1"
                inputMode="numeric"
                value={minPlaytime}
                onChange={(e) => setMinPlaytime(e.target.value)}
                className="w-full rounded-xl border border-[#332E42] bg-[#262232] px-3 py-2 text-sm text-[#FAF6F0] focus:border-amber-400 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[#A69EB5]">Max (m)</label>
              <input
                type="number"
                min="1"
                inputMode="numeric"
                value={maxPlaytime}
                onChange={(e) => setMaxPlaytime(e.target.value)}
                className="w-full rounded-xl border border-[#332E42] bg-[#262232] px-3 py-2 text-sm text-[#FAF6F0] focus:border-amber-400 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[#A69EB5]">Setup (m)</label>
              <input
                type="number"
                min="0"
                inputMode="numeric"
                value={setupTime}
                onChange={(e) => setSetupTime(e.target.value)}
                className="w-full rounded-xl border border-[#332E42] bg-[#262232] px-3 py-2 text-sm text-[#FAF6F0] focus:border-amber-400 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="mb-1 block text-xs font-medium text-[#A69EB5]">Complexity</label>
              <select
                value={weight}
                onChange={(e) => setWeight(e.target.value as GameWeight)}
                className="w-full rounded-xl border border-[#332E42] bg-[#262232] px-3 py-2.5 text-sm text-[#FAF6F0] focus:border-amber-400 focus:outline-none"
              >
                <option value="Light">Light</option>
                <option value="Medium">Medium</option>
                <option value="Heavy">Heavy</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[#A69EB5]">Style</label>
              <select
                value={mode}
                onChange={(e) => setMode(e.target.value as GameMode)}
                className="w-full rounded-xl border border-[#332E42] bg-[#262232] px-3 py-2.5 text-sm text-[#FAF6F0] focus:border-amber-400 focus:outline-none"
              >
                <option value="competitive">Competitive</option>
                <option value="coop">Co-op</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-[#A69EB5]">
              Mood tags (comma-separated)
            </label>
            <input
              type="text"
              placeholder="cozy, quick, puzzle, tense"
              value={moodTagsText}
              onChange={(e) => setMoodTagsText(e.target.value)}
              className="w-full rounded-xl border border-[#332E42] bg-[#262232] px-3 py-2 text-sm text-[#FAF6F0] focus:border-amber-400 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-[#A69EB5]">BGG Link</label>
            <input
              type="url"
              placeholder="https://boardgamegeek.com/boardgame/..."
              value={bggUrl}
              onChange={(e) => setBggUrl(e.target.value)}
              className="w-full rounded-xl border border-[#332E42] bg-[#262232] px-3 py-2 text-sm text-[#FAF6F0] focus:border-amber-400 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-[#A69EB5]">Notes</label>
            <textarea
              rows={2}
              placeholder="House rules, favorite expansion, setup tip..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full rounded-xl border border-[#332E42] bg-[#262232] px-3 py-2 text-sm text-[#FAF6F0] focus:border-amber-400 focus:outline-none"
            />
          </div>

          <div className="flex gap-2 pt-1">
            <button
              type="submit"
              disabled={saving}
              className="flex-1 rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-bold text-[#14111A] disabled:opacity-50"
            >
              {saving ? 'Saving…' : editingGame ? 'Save Changes' : 'Add to Shelf'}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-[#332E42] bg-[#262232] px-4 py-2.5 text-sm font-semibold text-[#C8C0D6]"
            >
              Cancel
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
