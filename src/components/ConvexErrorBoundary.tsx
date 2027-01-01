import { Component, type ReactNode } from 'react';

type Props = { children: ReactNode };
type State = { hasError: boolean; message: string };

/**
 * Displays a clear error banner when a real-time Convex subscription fails,
 * instead of silently falling back or rendering a blank page.
 */
export class ConvexErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message };
  }

  componentDidCatch(error: Error): void {
    console.error('Convex sync error:', error);
  }

  render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div className="mx-auto max-w-2xl px-4 pt-6">
          <div className="rounded-2xl border-2 border-[#f1bcc2] bg-[#fff1f2] px-5 py-4 text-sm font-bold text-[#a63643]">
            Không thể kết nối cơ sở dữ liệu Convex: {this.state.message || 'Lỗi không xác định.'}
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
