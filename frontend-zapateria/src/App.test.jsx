import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { AppShell } from './App';

const EXPECTED_NAV = [
  { to: '/zapatos', label: 'Zapatos' },
  { to: '/stock', label: 'Stock' },
  { to: '/movimientos', label: 'Movimientos' },
  { to: '/marcas', label: 'Marcas' },
  { to: '/categorias', label: 'Categorías' },
];

vi.mock('./api/axiosConfig', () => ({
  default: {
    get: vi.fn().mockResolvedValue({
      data: {
        data: [],
        meta: { total: 0, page: 1, limit: 10, lastPage: 1 },
      },
    }),
  },
}));

describe('AppShell y Enrutamiento', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renderiza los 5 ítems declarativos de navegación lateral y redirige "/" a "/zapatos"', async () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <AppShell />
      </MemoryRouter>,
    );

    expect(screen.getByText('Zapatería Admin')).toBeInTheDocument();
    for (const item of EXPECTED_NAV) {
      expect(screen.getByRole('link', { name: item.label })).toHaveAttribute('href', item.to);
    }

    expect(await screen.findByRole('button', { name: /nuevo zapato/i })).toBeInTheDocument();
  });

  it('muestra la pantalla 404 en rutas inexistentes y permite regresar al catálogo de Zapatos', async () => {
    const user = userEvent.setup();

    render(
      <MemoryRouter initialEntries={['/ruta-que-no-existe']}>
        <AppShell />
      </MemoryRouter>,
    );

    expect(await screen.findByText('Página no encontrada')).toBeInTheDocument();
    expect(screen.getByText('ERROR 404')).toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: /volver al catálogo de zapatos/i }));
    expect(await screen.findByRole('button', { name: /nuevo zapato/i })).toBeInTheDocument();
  });
});
