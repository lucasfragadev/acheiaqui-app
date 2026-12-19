import { Component, type ErrorInfo, type ReactNode } from "react";

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("[ErrorBoundary]", error, info.componentStack);
  }

  private readonly reset = () => {
    this.setState({ hasError: false });
  };

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) return this.props.fallback;

      return (
        <div className="min-h-screen bg-brand-base flex flex-col items-center justify-center gap-4 px-4">
          <p className="text-white text-lg font-medium">Algo deu errado.</p>
          <button
            onClick={this.reset}
            className="px-4 py-2 rounded-lg bg-gold-base text-brand-base font-semibold text-sm hover:opacity-90 transition-opacity"
          >
            Tentar novamente
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
