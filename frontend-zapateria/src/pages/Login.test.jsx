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

  it('redirige a /login cuando se intenta acceder a una ruta protegida sin sesión', () => {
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
    expect(screen.queryByText('Panel Privado')).not.toBeInTheDocument();
  });

  it('inicia sesión exitosamente con credenciales válidas y redirige a la ruta protegida', async () => {
    const user = userEvent.setup();
    api.post.mockResolvedValueOnce({
      data: {
        access_token: 'fake-jwt-token',
        expires_in: 43200,
        usuario: { id_usuario: 1, username: 'admin_test', nombre: 'Admin Test' },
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

    await user.type(screen.getByLabelText(/usuario/i), 'admin_test');
    await user.type(screen.getByLabelText(/contraseña/i), 'clave_secreta');
    await user.click(screen.getByRole('button', { name: /iniciar sesión/i }));

    expect(api.post).toHaveBeenCalledWith('/auth/login', {
      username: 'admin_test',
      password: 'clave_secreta',
    });
    expect(await screen.findByText('Catálogo Protegido')).toBeInTheDocument();
  });

  it('muestra alerta de error si las credenciales son incorrectas', async () => {
    const user = userEvent.setup();
    api.post.mockRejectedValueOnce({
      response: {
        data: { message: 'Usuario o contraseña incorrectos' },
      },
    });

    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/login']}>
          <Login />
        </MemoryRouter>
      </AuthProvider>,
    );

    await user.type(screen.getByLabelText(/usuario/i), 'admin_test');
    await user.type(screen.getByLabelText(/contraseña/i), 'incorrecta');
    await user.click(screen.getByRole('button', { name: /iniciar sesión/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Usuario o contraseña incorrectos',
    );
  });
});
