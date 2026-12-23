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
      message: error.message || 'An unexpected error interrupted this page.',
    };
  }

  componentDidCatch(error: Error): void {
    console.error('Folio ErrorBoundary caught error:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-paper text-ink flex items-center justify-center px-6">
          <div className="max-w-md w-full border border-rule bg-sheet p-8">
            <h1 className="font-serif text-2xl font-semibold tracking-tight mb-3">
              Something interrupted the page
            </h1>
            <p className="text-sm text-ink-2 leading-relaxed mb-6">
              Your saved entries are safe. Reload the page to return to your desk.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="accent-btn px-4 py-2 text-sm font-medium rounded-sm cursor-pointer focus-ring"
            >
              Reload page
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
