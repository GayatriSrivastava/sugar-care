import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'An unexpected error occurred.' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-background flex items-center justify-center p-4">
          <div className="card-surface max-w-md w-full text-center space-y-4">
            <AlertTriangle className="w-10 h-10 text-danger mx-auto" />
            <h1 className="text-xl font-bold text-ink">Something went wrong</h1>
            <p className="text-sm text-muted break-words">{this.state.message}</p>
            <button
              onClick={() => window.location.reload()}
              className="btn-primary w-full"
            >
              <RefreshCw className="w-4 h-4" />
              Reload SugarCare
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
