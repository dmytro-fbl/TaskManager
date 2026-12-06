import { Component, type ErrorInfo, type ReactNode } from 'react';
import { Button, Card } from './ui';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Unhandled UI error:', error, info);
  }

  private handleReload = () => {
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-bg-main px-4">
          <Card className="p-8 max-w-md w-full text-center space-y-4">
            <h1 className="text-lg font-semibold text-slate-900">Щось пішло не так</h1>
            <p className="text-sm text-slate-500">
              Сталася неочікувана помилка під час відображення сторінки. Спробуйте оновити сторінку.
            </p>
            <div className="flex justify-center">
              <Button variant="primary" onClick={this.handleReload}>
                Оновити сторінку
              </Button>
            </div>
          </Card>
        </div>
      );
    }

    return this.props.children;
  }
}
