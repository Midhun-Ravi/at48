import { Component } from 'react';
import type { ErrorInfo, ReactNode } from 'react';

interface Props {
  children: ReactNode;
  /** When this value changes (e.g. the route), a previously caught error is cleared. */
  resetKey?: string;
}

interface State {
  hasError: boolean;
}

/** Keeps a render error in one screen from blanking the whole app. */
export default class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Screen failed to render', error, info.componentStack);
  }

  componentDidUpdate(prev: Props) {
    if (this.state.hasError && prev.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false });
    }
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <div
        role="alert"
        className="mx-auto max-w-xl space-y-3 rounded-2xl border border-[#EADBCE] bg-white p-8 text-center shadow-sm"
      >
        <p className="text-base font-bold text-[#344F48]">Something went wrong on this screen.</p>
        <p className="text-sm text-[#6B7C77]">Your saved trips are unaffected. Start a fresh plan to continue.</p>
        <a href="/plan" className="inline-block text-sm font-semibold text-[#C65B32] hover:underline">
          Return to planning
        </a>
      </div>
    );
  }
}
