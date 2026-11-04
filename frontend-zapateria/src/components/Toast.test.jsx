import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, act, fireEvent } from '@testing-library/react';
import Toast from './Toast';
import { useToast } from '../hooks/useToast';

function DemoToast() {
  const { toast, showToast, closeToast } = useToast(4500);
  return (
    <div>
      <button type="button" onClick={() => showToast('Primer mensaje', 'success')}>
        Toast 1
      </button>
      <button type="button" onClick={() => showToast('Segundo mensaje', 'error')}>
        Toast 2
      </button>
      <Toast toast={toast} onClose={closeToast} />
    </div>
  );
}

describe('Toast y useToast', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('reinicia el temporizador al disparar un segundo toast sin cerrarlo prematuramente', () => {
    render(<DemoToast />);

    fireEvent.click(screen.getByText('Toast 1'));
    expect(screen.getByText('Primer mensaje')).toBeInTheDocument();

    // Avanzamos 3000ms (faltan 1500ms del primero) y disparamos el segundo
    act(() => {
      vi.advanceTimersByTime(3000);
    });
    fireEvent.click(screen.getByText('Toast 2'));
    expect(screen.getByText('Segundo mensaje')).toBeInTheDocument();
    expect(screen.getByRole('alert')).toBeInTheDocument();

    // Si el primer timer no se hubiera limpiado, a los +2000ms cerraría el segundo toast
    act(() => {
      vi.advanceTimersByTime(2000);
    });
    expect(screen.getByText('Segundo mensaje')).toBeInTheDocument();

    // Recién al completar los 4500ms del segundo toast desaparece
    act(() => {
      vi.advanceTimersByTime(2600);
    });
    expect(screen.queryByText('Segundo mensaje')).not.toBeInTheDocument();
  });

  it('permite cerrar manualmente la notificación con el botón accesible', () => {
    render(<DemoToast />);
    fireEvent.click(screen.getByText('Toast 1'));
    expect(screen.getByText('Primer mensaje')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /cerrar notificación/i }));
    expect(screen.queryByText('Primer mensaje')).not.toBeInTheDocument();
  });
});

