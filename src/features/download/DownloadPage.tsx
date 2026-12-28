import { useEffect, useState } from "react";
import QRCode from "qrcode";
import {
  ArrowLeft,
  Check,
  Copy,
  Download,
  ExternalLink,
  Smartphone,
} from "lucide-react";
import { usePWAInstall } from "../../hooks/usePWAInstall.ts";

interface DownloadPageProps {
  onOpenApp: () => void;
}

export function DownloadPage({ onOpenApp }: DownloadPageProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [qrUrl, setQrUrl] = useState<string>("");
  const [copied, setCopied] = useState(false);

  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const downloadUrl = `${origin}${import.meta.env.BASE_URL}download`;

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(downloadUrl || "/", {
      width: 240,
      margin: 2,
      color: {
        dark: "#0B1120",
        light: "#F8FAFC",
      },
    })
      .then((url) => {
        if (active) setQrUrl(url);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [downloadUrl]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(downloadUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API may be unavailable in restricted contexts
    }
  };

  return (
    <div className="min-h-screen bg-[#0B1120] text-slate-100 flex flex-col">
      <header className="h-14 border-b border-slate-800/90 px-4 sm:px-6 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onOpenApp}
          className="inline-flex items-center gap-2 text-xs font-medium text-slate-300 hover:text-white transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Повернутися в додаток
        </button>
        <span className="text-sm font-bold tracking-tight text-slate-100">КаналПульт</span>
      </header>

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-12">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
          {/* Left: Primary Install Block */}
          <div className="md:col-span-7 space-y-6">
            <div className="flex items-center gap-4">
              <img
                src={`${import.meta.env.BASE_URL}pwa-192x192.png`}
                alt="Іконка КаналПульт"
                className="w-16 h-16 rounded-2xl border border-slate-700 shrink-0"
              />
              <div>
                <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-50">
                  КаналПульт для Android
                </h1>
                <p className="text-xs sm:text-sm text-slate-400 mt-1">
                  Офіційна веб-установка (PWA) напряму з браузера Chrome
                </p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              {isInstalled ? (
                <button
                  type="button"
                  onClick={onOpenApp}
                  className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg text-sm font-semibold bg-emerald-600 text-white hover:bg-emerald-500 transition-colors"
                >
                  <Check className="w-4 h-4" />
                  Вже встановлено — відкрити
                </button>
              ) : isInstallable ? (
                <button
                  type="button"
                  onClick={() => void install()}
                  className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg text-sm font-semibold bg-red-600 text-white hover:bg-red-500 transition-colors"
                >
                  <Download className="w-4 h-4" />
                  Встановити на Android зараз
                </button>
              ) : (
                <a
                  href={downloadUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg text-sm font-semibold bg-red-600 text-white hover:bg-red-500 transition-colors"
                >
                  <ExternalLink className="w-4 h-4" />
                  Відкрити в окремому вікні Chrome
                </a>
              )}

              <button
                type="button"
                onClick={() => void handleCopy()}
                className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-lg text-sm font-medium bg-slate-800 border border-slate-700 text-slate-100 hover:bg-slate-700 transition-colors"
              >
                {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                {copied ? "Скопійовано" : "Скопіювати посилання"}
              </button>
            </div>

            <div className="p-3 rounded-lg border border-slate-800 bg-[#111827] text-xs font-mono-tabular text-slate-300 break-all">
              {downloadUrl}
            </div>

            <div className="space-y-4 rounded-xl border border-slate-800/90 bg-[#111827] p-5">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
                <Smartphone className="w-4 h-4 text-emerald-400" />
                {isIOS ? "Як встановити на iPhone / iPad" : "Як встановити на Android (Chrome)"}
              </div>
              {!isIOS ? (
                <ol className="list-decimal list-inside space-y-2 text-xs sm:text-sm text-slate-300 leading-relaxed">
                  <li>Відкрийте це посилання в браузері <strong className="text-slate-100">Google Chrome</strong> на телефоні.</li>
                  <li>Натисніть кнопку <strong className="text-slate-100">«Встановити на Android зараз»</strong> або відкрийте меню <strong className="text-slate-100">⋮</strong> у правому верхньому кутку.</li>
                  <li>Оберіть <strong className="text-slate-100">«Встановити додаток»</strong> або <strong className="text-slate-100">«Додати на головний екран»</strong>.</li>
                  <li>Готово: іконка <strong className="text-slate-100">КаналПульт</strong> з’явиться на телефоні й працюватиме на весь екран без панелі браузера.</li>
                </ol>
              ) : (
                <ol className="list-decimal list-inside space-y-2 text-xs sm:text-sm text-slate-300 leading-relaxed">
                  <li>Натисніть кнопку <strong className="text-slate-100">«Поділитися»</strong> на нижній панелі Safari.</li>
                  <li>Оберіть <strong className="text-slate-100">«На початковий екран»</strong>.</li>
                  <li>Підтвердьте додавання і запускайте як окремий додаток.</li>
                </ol>
              )}
              <p className="text-[11px] text-slate-500 pt-2 border-t border-slate-800/80">
                Це веб-додаток PWA (не окремий .apk файл з Google Play): оновлюється автоматично й не займає зайву пам’ять на телефоні.
              </p>
            </div>
          </div>

          {/* Right: QR Code */}
          <div className="md:col-span-5 rounded-xl border border-slate-800/90 bg-[#111827] p-6 flex flex-col items-center text-center gap-4">
            <div className="text-sm font-semibold text-slate-100">
              Або наведи камеру телефону
            </div>
            {qrUrl ? (
              <img
                src={qrUrl}
                alt="QR-код для відкриття сторінки встановлення на Android"
                className="w-52 h-52 rounded-xl border border-slate-700 bg-white p-2"
              />
            ) : (
              <div className="w-52 h-52 rounded-xl border border-slate-800 bg-[#0B1120] flex items-center justify-center text-xs text-slate-500">
                Генерація QR...
              </div>
            )}
            <p className="text-xs text-slate-400 leading-relaxed max-w-xs">
              Скануй QR-код камерою Android — сторінка відкриється в Chrome, де можна одразу встановити додаток на екран.
            </p>
          </div>
        </div>

        {/* Obtainium Section */}
        <section className="mt-8 rounded-xl border border-slate-800/90 bg-[#111827] p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm sm:text-base font-semibold text-slate-100">
                Завантаження та автооновлення через Obtainium
              </h2>
              <p className="text-xs text-slate-400 mt-1">
                Для Obtainium потрібен готовий `.apk` у GitHub Releases — у проєкті вже додано workflow збірки `.github/workflows/android-apk.yml`.
              </p>
            </div>
            <a
              href="https://github.com/ImranR98/Obtainium"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-slate-800 border border-slate-700 text-slate-100 hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0"
            >
              <ExternalLink className="w-3.5 h-3.5 text-blue-400" />
              Офіційний Obtainium
            </a>
          </div>

          <ol className="list-decimal list-inside space-y-1.5 text-xs text-slate-300 leading-relaxed">
            <li>Експортуй цей проєкт на GitHub через кнопку <strong className="text-slate-100">GitHub</strong>.</li>
            <li>У репозиторії відкрий <strong className="text-slate-100">Actions → Build Android APK for Obtainium → Run workflow</strong> (або створи тег <code className="font-mono-tabular text-slate-200">v1.0.0</code>).</li>
            <li>Коли збірка завершиться, в <strong className="text-slate-100">Releases</strong> з’явиться файл <code className="font-mono-tabular text-slate-200">kanalpult-v1.0.0.apk</code>.</li>
            <li>В <strong className="text-slate-100">Obtainium</strong> натисни <strong className="text-slate-100">Add App</strong> і встав посилання на свій репозиторій (<code className="font-mono-tabular text-slate-200">https://github.com/ТВІЙ-ЛОГІН/НАЗВА-РЕПО</code>).</li>
          </ol>
        </section>
      </main>
    </div>
  );
}
