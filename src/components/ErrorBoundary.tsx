import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    message: '',
  };

  public static getDerivedStateFromError(error: Error): State {
    let display = error.message || 'An unexpected error occurred.';
    try {
      const parsed = JSON.parse(display) as { error?: string };
      if (parsed && typeof parsed.error === 'string') {
        display = parsed.error;
      }
    } catch {
      // Plain error string
    }
    return { hasError: true, message: display };
  }

  public componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Application error boundary caught:', error, info);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#040914] p-6 text-[#f4f8fc]">
          <div className="surface-night max-w-md rounded-2xl p-8 text-center">
            <h1 className="font-display text-3xl font-semibold text-[#f6df9d]">
              Something went quiet
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-[#c9d7ee]">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.assign('/')}
              className="mt-6 inline-flex items-center justify-center rounded-lg bg-[#e4b85e] px-5 py-2.5 text-sm font-semibold text-[#0a1326] transition-colors hover:bg-[#f1cf82]"
            >
              Return to Wonderland
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
