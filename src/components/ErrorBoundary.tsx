import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'Something unexpected happened.',
    };
  }

  componentDidCatch(error: Error): void {
    console.error('Planet Bloom ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center p-6 bg-[var(--pb-bg)] text-[var(--pb-ink)]">
          <div className="max-w-md w-full rounded-3xl border border-[var(--pb-border)] bg-[var(--pb-surface-solid)] p-7 text-center space-y-4 shadow-xl">
            <p className="text-3xl" aria-hidden="true">
              🪴
            </p>
            <h1 className="pb-font-display text-2xl font-extrabold">
              Oops, a leaf tripped!
            </h1>
            <p className="text-xs text-[var(--pb-ink-muted)] leading-relaxed break-words">
              {this.state.message.startsWith('{')
                ? 'A cloud sync request could not be completed. Please sign in again or reload.'
                : this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 rounded-xl bg-lime-neon text-forest-950 font-bold text-xs cursor-pointer hover:brightness-95"
            >
              Reload Planet Bloom
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
