import { PlusSquare, Share, X } from 'lucide-react';

interface IosInstallBannerProps {
  visible: boolean;
  onDismiss: () => void;
}

export function isIosSafariNonStandalone(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent;
  const isIos = /iPhone|iPad|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isSafari = /Safari/i.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS/i.test(ua);
  const isStandalone =
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
  return isIos && isSafari && !isStandalone;
}

export function IosInstallBanner({ visible, onDismiss }: IosInstallBannerProps) {
  if (!visible) return null;

  return (
    <div className="mx-4 mt-3 rounded-2xl border border-amber-500/35 bg-amber-500/10 px-3.5 py-3 text-sm text-[#FAF6F0] animate-pop-in">
      <div className="flex items-start gap-3">
        <div className="mt-0.5 rounded-xl bg-amber-500/20 p-2 text-amber-400">
          <Share className="h-4 w-4" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="font-semibold text-amber-200">Add Game Night to Home Screen</div>
          <p className="mt-0.5 text-xs leading-relaxed text-[#D7CFE3]">
            Tap <span className="inline-flex items-center gap-0.5 font-medium text-[#FAF6F0]"><Share className="h-3 w-3" /> Share</span> in Safari, then choose{' '}
            <span className="inline-flex items-center gap-0.5 font-medium text-[#FAF6F0]"><PlusSquare className="h-3 w-3" /> Add to Home Screen</span> for full-screen offline use.
          </p>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss install banner"
          className="rounded-lg p-1 text-[#A69EB5] hover:bg-white/10 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
