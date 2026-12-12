import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  State
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || 'UNEXPECTED CARTRIDGE ERROR',
    };
  }

  componentDidCatch(error: Error) {
    console.error('Chessr ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center p-4 bg-[var(--gb-shell-bg)]">
          <div className="pixel-panel gb-lcd-surface max-w-lg w-full p-6 text-center space-y-4">
            <h1 className="font-pixel-display text-sm uppercase">
              CARTRIDGE LINK ERROR
            </h1>
            <p className="text-xs break-words opacity-90">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="pixel-btn-dark px-4 py-2 font-pixel-display text-xs"
            >
              RESET SYSTEM
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
