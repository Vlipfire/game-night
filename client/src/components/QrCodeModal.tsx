import { Check, Copy, Eye, EyeOff, Smartphone, X } from 'lucide-react';
import QRCode from 'qrcode';
import { useEffect, useState } from 'react';

interface QrCodeModalProps {
  open: boolean;
  title: string;
  subtitle: string;
  url: string;
  previewNode?: React.ReactNode;
  onClose: () => void;
}

export function QrCodeModal({
  open,
  title,
  subtitle,
  url,
  previewNode,
  onClose,
}: QrCodeModalProps) {
  const [dataUrl, setDataUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);
  const [peeking, setPeeking] = useState(false);

  useEffect(() => {
    if (!open || !url) return;
    setCopied(false);
    setPeeking(false);
    void QRCode.toDataURL(url, {
      width: 280,
      margin: 2,
      color: {
        dark: '#14111a',
        light: '#faf6f0',
      },
    })
      .then(setDataUrl)
      .catch(() => setDataUrl(''));
  }, [open, url]);

  if (!open) return null;

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
      <div className="max-h-[92vh] w-full max-w-sm overflow-y-auto rounded-3xl border border-amber-400/40 bg-[#1C1924] p-5 shadow-2xl animate-pop-in">
        <div className="mb-3 flex items-start justify-between gap-2">
          <div>
            <h3 className="text-lg font-bold text-[#FAF6F0]">{title}</h3>
            <p className="mt-0.5 text-xs text-[#C8C0D6]">{subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close QR modal"
            className="rounded-lg p-1.5 text-[#A69EB5] hover:bg-white/10"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex flex-col items-center rounded-2xl border border-[#332E42] bg-[#FAF6F0] p-4">
          {dataUrl ? (
            <img src={dataUrl} alt="Secret key QR code" className="h-56 w-56 rounded-lg" />
          ) : (
            <div className="flex h-56 w-56 items-center justify-center text-xs text-[#332E42]">
              Generating QR…
            </div>
          )}
          <div className="mt-2 flex items-center gap-1.5 text-[11px] font-semibold text-[#2A2538]">
            <Smartphone className="h-3.5 w-3.5" />
            Scan with any iPhone or Android camera
          </div>
        </div>

        <div className="mt-3 flex gap-2">
          <button
            type="button"
            onClick={handleCopy}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#332E42] bg-[#262232] px-3 py-2 text-xs font-semibold text-[#FAF6F0]"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? 'Link Copied!' : 'Copy Link'}
          </button>
          {previewNode && (
            <button
              type="button"
              onClick={() => setPeeking((v) => !v)}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-amber-500/35 bg-amber-500/15 px-3 py-2 text-xs font-semibold text-amber-200"
            >
              {peeking ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              {peeking ? 'Hide Preview' : 'Peek Here'}
            </button>
          )}
        </div>

        {peeking && previewNode && (
          <div className="mt-3 rounded-2xl border border-[#332E42] bg-[#121016] p-3">
            {previewNode}
          </div>
        )}

        <p className="mt-3 text-center text-[10px] text-[#A69EB5]">
          Works without Wi-Fi sync — the secret key is encoded directly in the link.
        </p>
      </div>
    </div>
  );
}
