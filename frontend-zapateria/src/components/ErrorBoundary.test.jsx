import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ErrorBoundary from './ErrorBoundary';

describe('ErrorBoundary component', () => {
  it('renderiza normalmente sus hijos cuando no ocurre ningún error', () => {
    render(
      <ErrorBoundary>
        <p>Contenido sin errores</p>
      </ErrorBoundary>,
    );

    expect(screen.getByText('Contenido sin errores')).toBeInTheDocument();
  });

  it('captura errores de renderizado, muestra el cartel de alerta y permite recuperarse al pulsar Reintentar', async () => {
    const user = userEvent.setup();
    const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const onResetMock = vi.fn();
    let shouldThrow = true;

    function BrokenChild() {
      if (shouldThrow) {
        throw new Error('Fallo simulado de renderizado');
      }
      return <p>Sección recuperada correctamente</p>;
    }

    render(
      <ErrorBoundary onReset={onResetMock}>
        <BrokenChild />
      </ErrorBoundary>,
    );

    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(screen.getByText('Ocurrió un problema inesperado')).toBeInTheDocument();

    shouldThrow = false;
    await user.click(screen.getByRole('button', { name: /reintentar/i }));

    expect(onResetMock).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Sección recuperada correctamente')).toBeInTheDocument();
    consoleErrorSpy.mockRestore();
  });
});

