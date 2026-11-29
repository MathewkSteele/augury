import { Component, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
  /** when this changes, the boundary tries its children again */
  resetKey?: string;
}

/**
 * Keeps one broken screen from blanking the whole app. The campaign and the table are
 * saved in the browser on every change, so nothing is lost when this shows.
 */
export class ErrorBoundary extends Component<Props, { error: Error | null }> {
  state: { error: Error | null } = { error: null };

  static getDerivedStateFromError(error: Error): { error: Error } {
    return { error };
  }

  componentDidUpdate(prev: Props): void {
    if (prev.resetKey !== this.props.resetKey && this.state.error) this.setState({ error: null });
  }

  render(): ReactNode {
    const { error } = this.state;
    if (!error) return this.props.children;
    return (
      <main style={{ padding: '16px 20px' }}>
        <section className="panel">
          <div className="empty" role="alert">
            <h3>Something broke on this screen</h3>
            <p>You haven’t lost anything. Your campaign and your fight are saved in this browser, and the other screens still work.</p>
            <p className="hint" style={{ marginTop: 8 }}>
              {error.message}
            </p>
            <button className="btn primary" style={{ marginTop: 14 }} onClick={() => location.reload()}>
              Reload
            </button>
          </div>
        </section>
      </main>
    );
  }
}
