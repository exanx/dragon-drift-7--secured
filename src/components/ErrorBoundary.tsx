import { Component, ErrorInfo, ReactNode } from 'react';
import { PlaqueCorners, ScrollDivider, SealStamp } from './DragonEmblem';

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
    return {
      hasError: true,
      message: error.message || 'An unexpected error occurred.',
    };
  }

  public componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Dragon Drift ErrorBoundary caught:', error, info.componentStack);
  }

  private handleReload = (): void => {
    this.setState({ hasError: false, message: '' });
    window.location.reload();
  };

  public render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-5 modal-backdrop bg-[#120d26] text-[#fff6e5]">
          <div className="lacquer-panel w-full max-w-[360px] rounded-3xl px-6 py-7 text-center animate-modal">
            <PlaqueCorners />
            <div className="relative flex flex-col items-center">
              <SealStamp label="雲" className="mb-2.5 w-7 h-7" />
              <h2
                className="text-2xl font-bold"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                Skies momentarily clouded
              </h2>
              <ScrollDivider className="w-full mt-3.5" />
              <p className="mt-3 text-sm text-[#ffe6bc]/80 leading-relaxed">
                Something interrupted Dragon Drift. Refresh to return to flight.
              </p>
              <button
                type="button"
                onClick={this.handleReload}
                className="mt-5 vermilion-cta w-full min-h-[50px] rounded-2xl text-base font-bold cursor-pointer"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                Reload
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
