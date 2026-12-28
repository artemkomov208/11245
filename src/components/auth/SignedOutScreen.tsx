import { AlertCircle, BarChart3, DollarSign, Loader2, Users } from "lucide-react";
import { OfflineIndicator } from "../common/OfflineIndicator.tsx";
import { PWAInstallButton } from "../common/PWAInstallButton.tsx";

interface SignedOutScreenProps {
  onSignIn: () => void;
  isSigningIn: boolean;
  error: string | null;
}

export function SignedOutScreen({ onSignIn, isSigningIn, error }: SignedOutScreenProps) {
  return (
    <div className="min-h-screen bg-[#0B1120] text-slate-100 flex flex-col justify-between px-6 py-10">
      <header className="max-w-5xl w-full mx-auto flex items-center justify-between gap-3">
        <span className="text-lg font-bold tracking-tight text-slate-100 whitespace-nowrap shrink-0">
          КаналПульт
        </span>
        <div className="flex items-center gap-3">
          <span className="hidden sm:inline text-xs text-slate-400">Облік YouTube-каналів та монетизації</span>
          <PWAInstallButton compact />
        </div>
      </header>

      <main className="max-w-5xl w-full mx-auto py-12 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
        <div className="lg:col-span-7 space-y-6">
          <h1 className="text-3xl sm:text-5xl font-bold tracking-tight leading-[1.15] text-slate-50 [text-wrap:balance]">
            Рахуйте підписників, аналітику та реальний дохід ваших YouTube-каналів
          </h1>
          <p className="text-base text-slate-400 leading-relaxed max-w-xl">
            Увійдіть через Google, щоб зберігати дані ваших каналів, щоденний приріст підписників, статистику відео, RPM/CPM, спонсорські інтеграції та чистий прибуток у хмарі.
          </p>

          <div className="pt-2 flex flex-col sm:flex-row sm:items-center gap-4">
            <button
              type="button"
              onClick={onSignIn}
              disabled={isSigningIn}
              className="inline-flex items-center justify-center gap-3 px-6 py-3 rounded-lg bg-white text-slate-900 font-semibold text-sm hover:bg-slate-100 transition-colors disabled:opacity-60 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 whitespace-nowrap shrink-0"
            >
              {isSigningIn ? (
                <Loader2 className="w-4 h-4 animate-spin text-slate-700" />
              ) : (
                <svg viewBox="0 0 48 48" className="w-4 h-4 shrink-0" aria-hidden="true">
                  <path
                    fill="#EA4335"
                    d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                  />
                  <path
                    fill="#4285F4"
                    d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                  />
                  <path
                    fill="#34A853"
                    d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                  />
                </svg>
              )}
              {isSigningIn ? "Вхід у систему..." : "Увійти через Google"}
            </button>
          </div>

          {error && (
            <div className="flex items-start gap-2.5 p-3 rounded-lg bg-rose-950/35 border border-rose-900/60 text-xs text-rose-300 max-w-lg">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 divide-y divide-slate-800/80 border border-slate-800/90 rounded-xl bg-[#111827]">
          <div className="p-5 flex items-start gap-4">
            <Users className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
            <div>
              <h2 className="text-sm font-semibold text-slate-100">Підписники та ріст</h2>
              <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                Фіксуйте щоденні заміри по кожному своєму каналу та відстежуйте чистий приріст аудиторії на графіках.
              </p>
            </div>
          </div>
          <div className="p-5 flex items-start gap-4">
            <BarChart3 className="w-5 h-5 text-blue-400 shrink-0 mt-0.5" />
            <div>
              <h2 className="text-sm font-semibold text-slate-100">Аналітика каналів і відео</h2>
              <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                Контролюйте перегляди, години перегляду, CTR, утримання, RPM та ефективність Long і Shorts.
              </p>
            </div>
          </div>
          <div className="p-5 flex items-start gap-4">
            <DollarSign className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
            <div>
              <h2 className="text-sm font-semibold text-slate-100">Підрахунок грошей</h2>
              <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                Окремий облік реклами AdSense, спонсорських інтеграцій і донатів з урахуванням податку та курсу валют USD / EUR / UAH.
              </p>
            </div>
          </div>
        </div>
      </main>

      <footer className="max-w-5xl w-full mx-auto text-xs text-slate-500 flex flex-wrap items-center justify-between gap-2 pt-6 border-t border-slate-800/70">
        <span>КаналПульт</span>
        <span>Усі дані приватно закріплені за вашим акаунтом Google</span>
      </footer>
      <OfflineIndicator />
    </div>
  );
}
