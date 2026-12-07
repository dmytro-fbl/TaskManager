import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider, useToast } from './Toast';

function ToastHarness() {
  const { showToast } = useToast();
  return (
    <div>
      <button type="button" onClick={() => showToast('Збережено')}>
        Show OK
      </button>
      <button type="button" onClick={() => showToast('Помилка доступу', 'error')}>
        Show Error
      </button>
    </div>
  );
}

describe('ToastProvider & useToast', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('throws when useToast is used outside ToastProvider', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => render(<ToastHarness />)).toThrow('useToast must be used within ToastProvider');
    spy.mockRestore();
  });

  it('shows success and error toasts and dismisses manually', () => {
    vi.useFakeTimers();
    render(
      <ToastProvider>
        <ToastHarness />
      </ToastProvider>,
    );

    fireEvent.click(screen.getByText('Show OK'));
    expect(screen.getByRole('status')).toHaveTextContent('Збережено');

    fireEvent.click(screen.getByText('Show Error'));
    expect(screen.getByRole('status')).toHaveTextContent('Помилка доступу');

    fireEvent.click(screen.getByLabelText('Закрити сповіщення'));
    act(() => {
      vi.advanceTimersByTime(350);
    });
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('auto-dismisses toast after duration', () => {
    vi.useFakeTimers();
    render(
      <ToastProvider>
        <ToastHarness />
      </ToastProvider>,
    );

    fireEvent.click(screen.getByText('Show OK'));
    expect(screen.getByRole('status')).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(2000 + 350);
    });
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });
});
