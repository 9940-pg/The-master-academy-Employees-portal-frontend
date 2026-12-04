import React from 'react';
import { AlertTriangle } from 'lucide-react';
import { BrandLogo } from './BrandLogo';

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
    return { hasError: true, message: error?.message || 'Unexpected UI error' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-[100dvh] academy-page-bg flex items-center justify-center p-6">
          <div className="w-full max-w-md academy-card p-8 text-center space-y-4">
            <div className="flex justify-center">
              <BrandLogo size="lg" />
            </div>
            <div className="w-11 h-11 rounded-full bg-academy-pill-redBg text-academy-pill-redText mx-auto flex items-center justify-center">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <h1 className="text-xl font-bold text-academy-text">Something went wrong</h1>
            <p className="text-xs text-academy-muted leading-relaxed">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.assign('/dashboard')}
              className="academy-btn-primary h-10 px-6 text-xs"
            >
              Reload Portal
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
