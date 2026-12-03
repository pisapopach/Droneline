import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public state: ErrorBoundaryState = {
    hasError: false,
    message: '',
  };

  public static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'Unexpected application error',
    };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    console.error('Application ErrorBoundary caught:', error, errorInfo);
  }

  public render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen w-full bg-[#0B0F17] text-white flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-2xl border border-white/12 bg-[#111722] p-6 space-y-4 shadow-2xl">
            <h2 className="text-lg font-bold text-[#FACC15]">Ошибка подключения или данных</h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              Произошла ошибка при работе с базой данных или интерфейсом. Перезагрузите страницу и попробуйте снова.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="w-full rounded-xl bg-[#EAB308] hover:bg-[#FACC15] px-4 py-2.5 text-sm font-bold text-[#111410] transition-colors cursor-pointer"
            >
              Перезагрузить
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
