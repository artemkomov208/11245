import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Check, Copy, ExternalLink, Smartphone, X } from "lucide-react";
import { usePWAInstall } from "../../hooks/usePWAInstall.ts";

interface PWAInstallButtonProps {
  compact?: boolean;
}

export function PWAInstallButton({ compact = false }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const [qrUrl, setQrUrl] = useState("");
  const [copied, setCopied] = useState(false);

  const downloadUrl =
    typeof window !== "undefined" ? `${window.location.origin}${import.meta.env.BASE_URL}download` : `${import.meta.env.BASE_URL}download`;

  useEffect(() => {
    if (!showGuide || qrUrl) return;
    let active = true;
    QRCode.toDataURL(downloadUrl, {
      width: 200,
      margin: 2,
      color: { dark: "#0B1120", light: "#F8FAFC" },
    })
      .then((url) => {
        if (active) setQrUrl(url);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [showGuide, qrUrl, downloadUrl]);

  if (isInstalled) return null;

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuide(true);
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(downloadUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => void handleClick()}
        className={
          compact
            ? "inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-slate-800 text-slate-100 border border-slate-700 hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0"
            : "w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-medium bg-slate-800 text-slate-100 border border-slate-700 hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0"
        }
        title="Перейти на сайт і встановити на Android"
      >
        <Smartphone className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
        <span>{compact ? "Скачати" : "Скачати на Android"}</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-install-title"
        >
          <div className="w-full max-w-sm rounded-xl border border-slate-800 bg-[#111827] overflow-hidden my-4">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800/80">
              <h3 id="pwa-install-title" className="text-sm font-semibold text-slate-100">
                Завантажити на телефон
              </h3>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="p-1 rounded-md text-slate-400 hover:text-white hover:bg-slate-800"
                aria-label="Закрити"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs text-slate-300 leading-relaxed">
              {/* Primary direct redirect button */}
              <a
                href={downloadUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold bg-red-600 text-white hover:bg-red-500 transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Відкрити сайт для встановлення
              </a>

              {/* Scannable QR code */}
              {qrUrl && (
                <div className="flex flex-col items-center gap-2 pt-1">
                  <img
                    src={qrUrl}
                    alt="QR-код для завантаження на Android"
                    className="w-40 h-40 rounded-lg border border-slate-700 bg-white p-1.5"
                  />
                  <span className="text-[11px] text-slate-400">
                    Наведи камеру Android, щоб відкрити сторінку
                  </span>
                </div>
              )}

              {/* Copy link button */}
              <button
                type="button"
                onClick={() => void handleCopy()}
                className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-medium bg-slate-800 border border-slate-700 text-slate-200 hover:bg-slate-700 transition-colors"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? "Посилання скопійовано" : "Скопіювати посилання"}
              </button>

              {!isIOS ? (
                <div className="space-y-1.5 pt-2 border-t border-slate-800/70">
                  <div className="font-semibold text-slate-100">На Android (Chrome):</div>
                  <p>
                    На відкритому сайті натисни «Встановити» або меню <strong>⋮</strong> → <strong>«Встановити додаток»</strong>.
                  </p>
                </div>
              ) : (
                <div className="space-y-1.5 pt-2 border-t border-slate-800/70">
                  <div className="font-semibold text-slate-100">На iPhone / iPad (Safari):</div>
                  <p>
                    Натисни <strong>«Поділитися»</strong> → <strong>«На початковий екран»</strong>.
                  </p>
                </div>
              )}
            </div>

            <div className="px-5 py-3 border-t border-slate-800/80 bg-[#0D1424] flex justify-end">
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="px-4 py-1.5 rounded-lg text-xs font-medium bg-slate-800 text-slate-100 hover:bg-slate-700 transition-colors"
              >
                Закрити
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
