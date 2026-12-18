import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { AuthProvider } from '../context/AuthContext';
import ProtectedRoute from '../components/ProtectedRoute';
import Login from './Login';
import api from '../api/axiosConfig';

vi.mock('../api/axiosConfig', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    default: {
      post: vi.fn(),
      get: vi.fn(),
    },
  };
});

describe('Autenticación y Login', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  it('redirige a /login cuando se intenta acceder a una ruta protegida sin sesión y no expone políticas de contraseña', () => {
    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/zapatos']}>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route
              path="/zapatos"
              element={
                <ProtectedRoute>
                  <div>Panel Privado</div>
                </ProtectedRoute>
              }
            />
          </Routes>
        </MemoryRouter>
      </AuthProvider>,
    );

    expect(screen.getByRole('button', { name: /iniciar sesión/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/usuario/i)).toHaveAttribute('maxLength', '10');
    expect(screen.getByLabelText(/contraseña/i)).toHaveAttribute('maxLength', '10');
    expect(
      screen.queryByText(/requiere mínimo 1 mayúscula/i),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText(/distingue mayúsculas y minúsculas/i),
    ).not.toBeInTheDocument();
    expect(screen.queryByText('Panel Privado')).not.toBeInTheDocument();
  });

  it('inicia sesión exitosamente con credenciales válidas y redirige a la ruta protegida', async () => {
    const user = userEvent.setup();
    api.post.mockResolvedValueOnce({
      data: {
        access_token: 'fake-jwt-token',
        expires_in: 43200,
        usuario: { id_usuario: 1, username: 'AdminTest', nombre: 'Admin Test' },
      },
    });

    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/login']}>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route
              path="/zapatos"
              element={
                <ProtectedRoute>
                  <div>Catálogo Protegido</div>
                </ProtectedRoute>
              }
            />
          </Routes>
        </MemoryRouter>
      </AuthProvider>,
    );

    await user.type(screen.getByLabelText(/usuario/i), 'AdminTest');
    await user.type(screen.getByLabelText(/contraseña/i), 'Clave123');
    await user.click(screen.getByRole('button', { name: /iniciar sesión/i }));

    expect(api.post).toHaveBeenCalledWith('/auth/login', {
      username: 'AdminTest',
      password: 'Clave123',
    });
    expect(await screen.findByText('Catálogo Protegido')).toBeInTheDocument();
  });

  it('muestra alerta de error específica si las credenciales son incorrectas', async () => {
    const user = userEvent.setup();
    api.post.mockRejectedValueOnce({
      response: {
        data: { message: 'Contraseña incorrecta' },
      },
    });

    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/login']}>
          <Login />
        </MemoryRouter>
      </AuthProvider>,
    );

    await user.type(screen.getByLabelText(/usuario/i), 'AdminTest');
    await user.type(screen.getByLabelText(/contraseña/i), 'Mal123');
    await user.click(screen.getByRole('button', { name: /iniciar sesión/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Contraseña incorrecta',
    );
  });
});
