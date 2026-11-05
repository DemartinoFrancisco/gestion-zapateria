import { useState, useEffect, useCallback } from 'react';
import api, {
  getStoredSession,
  saveStoredSession,
  clearStoredSession,
} from '../api/axiosConfig';
import { AuthContext } from '../hooks/useAuth';

export function AuthProvider({ children }) {
  const [session, setSession] = useState(() => getStoredSession());

  const logout = useCallback(() => {
    clearStoredSession();
    setSession(null);
  }, []);

  useEffect(() => {
    const handleUnauthorized = () => {
      setSession(null);
    };

    window.addEventListener('zapateria:unauthorized', handleUnauthorized);
    return () => {
      window.removeEventListener('zapateria:unauthorized', handleUnauthorized);
    };
  }, []);

  const login = useCallback(async ({ username, password }) => {
    const response = await api.post('/auth/login', { username, password });
    const { access_token, usuario, expires_in } = response.data;
    const saved = saveStoredSession({ access_token, usuario, expires_in });
    setSession(saved);
    return usuario;
  }, []);

  const value = {
    user: session?.usuario ?? null,
    token: session?.access_token ?? null,
    isAuthenticated: Boolean(session?.access_token && session?.usuario),
    login,
    logout,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
