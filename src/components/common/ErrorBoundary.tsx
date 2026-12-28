import { Component, type ErrorInfo, type ReactNode } from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string | null;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public state: ErrorBoundaryState = {
    hasError: false,
    errorMessage: null,
  };

  public static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || "Невідома помилка під час завантаження.",
    };
  }

  public componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("App ErrorBoundary caught error:", error, info.componentStack);
  }

  private handleReload = () => {
    window.location.reload();
  };

  public render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="min-h-screen bg-[#0B1120] text-slate-100 flex items-center justify-center p-6">
        <div className="w-full max-w-md rounded-2xl border border-rose-500/30 bg-[#111827] p-6 shadow-2xl">
          <div className="flex items-center gap-3 mb-4">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-500/15 text-rose-400">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base font-bold text-white">Сталася помилка інтерфейсу</h1>
              <p className="text-xs text-slate-400">Сторінка не змогла коректно відобразитися</p>
            </div>
          </div>

          {this.state.errorMessage && (
            <div className="mb-5 rounded-xl border border-slate-800 bg-[#0B1120] px-3.5 py-2.5 text-xs font-mono text-slate-300 break-words max-h-32 overflow-y-auto">
              {this.state.errorMessage}
            </div>
          )}

          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={this.handleReload}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-sky-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-sky-400 cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" />
              Перезавантажити сторінку
            </button>
            <p className="text-center text-[11px] text-slate-500">
              Якщо помилка повторюється, перевірте підключення до інтернету та авторизацію.
            </p>
          </div>
        </div>
      </div>
    );
  }
}
