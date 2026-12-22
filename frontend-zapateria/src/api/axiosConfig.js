import axios from 'axios';

export const AUTH_STORAGE_KEY = 'zapateria_auth_session';

export function getStoredSession() {
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) return null;
    const session = JSON.parse(raw);
    if (!session?.access_token || !session?.usuario) {
      localStorage.removeItem(AUTH_STORAGE_KEY);
      return null;
    }
    if (session.expiresAt && Date.now() >= session.expiresAt) {
      localStorage.removeItem(AUTH_STORAGE_KEY);
      return null;
    }
    return session;
  } catch {
    return null;
  }
}

export function saveStoredSession({ access_token, usuario, expires_in = 12 * 60 * 60 }) {
  const session = {
    access_token,
    usuario,
    expiresAt: Date.now() + expires_in * 1000,
  };
  localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(session));
  return session;
}

export function clearStoredSession() {
  localStorage.removeItem(AUTH_STORAGE_KEY);
}

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:3000',
  timeout: 60000,
});

api.interceptors.request.use((config) => {
  const session = getStoredSession();
  if (session?.access_token) {
    config.headers = config.headers ?? {};
    config.headers.Authorization = `Bearer ${session.access_token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error?.response?.status;
    const requestUrl = error?.config?.url || '';
    const isLoginRequest = requestUrl.includes('/auth/login');

    if (status === 401 && !isLoginRequest) {
      clearStoredSession();
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('zapateria:unauthorized'));
      }
    }
    return Promise.reject(error);
  },
);

export default api;
