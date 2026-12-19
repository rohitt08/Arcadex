import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface Props {
  children: ReactNode;
  fallbackTitle?: string;
}

interface State {
  hasError: boolean;
  message: string;
}

export default class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'Unexpected rendering error.' };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[Arcadex ErrorBoundary]', error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="rounded-2xl border border-[#FF5E7E]/35 bg-[#FF5E7E]/12 p-8 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#1E213A] text-[#FF7A95] shadow-sm">
            <AlertTriangle className="h-6 w-6" />
          </div>
          <h3 className="font-display text-lg font-bold text-[#F4F5FF]">
            {this.props.fallbackTitle ?? 'Something tripped up this module'}
          </h3>
          <p className="mt-1.5 text-sm text-[#A8ACC8]">{this.state.message}</p>
          <button
            type="button"
            onClick={() => this.setState({ hasError: false, message: '' })}
            className="mt-4 inline-flex items-center gap-2 rounded-2xl bg-[#7856FF] px-4 py-2 text-sm font-bold text-white hover:bg-[#896BFF] cursor-pointer"
          >
            <RefreshCw className="h-4 w-4" />
            Try Again
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
