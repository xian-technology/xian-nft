import { Component, type ReactNode } from "react";
import { EmptyState } from "./EmptyState";

interface State {
  err: Error | null;
}

export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { err: null };

  static getDerivedStateFromError(err: Error): State {
    return { err };
  }

  componentDidCatch(err: Error) {
    console.error("UI error:", err);
  }

  reset = () => this.setState({ err: null });

  render() {
    if (this.state.err) {
      return (
        <div className="shell">
          <EmptyState title="This page stopped working" description={this.state.err.message}>
            <button type="button" className="btn btn-primary" onClick={this.reset}>
              Try again
            </button>
          </EmptyState>
        </div>
      );
    }
    return this.props.children;
  }
}
