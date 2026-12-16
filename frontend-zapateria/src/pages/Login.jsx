import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';

export default function Login() {
  const { isAuthenticated, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [serverError, setServerError] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    defaultValues: {
      username: '',
      password: '',
    },
  });

  if (isAuthenticated) {
    const redirectTo = location.state?.from?.pathname || '/zapatos';
    return <Navigate to={redirectTo} replace />;
  }

  const onSubmit = async (data) => {
    setServerError('');
    try {
      await login({
        username: data.username.trim(),
        password: data.password,
      });
      const redirectTo = location.state?.from?.pathname || '/zapatos';
      navigate(redirectTo, { replace: true });
    } catch (err) {
      const msg =
        err?.response?.data?.message ||
        'No se pudo iniciar sesión. Verificá tu usuario y contraseña.';
      setServerError(Array.isArray(msg) ? msg[0] : msg);
    }
  };

  return (
    <div className="min-h-screen bg-gray-900 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden border border-gray-800">
        {/* Encabezado */}
        <div className="bg-gray-900 px-8 py-7 text-center border-b border-gray-800">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-blue-600 text-white mb-3 shadow-md">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2"
                d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
              />
            </svg>
          </div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Zapatería Admin</h1>
          <p className="text-sm text-gray-400 mt-1">
            Ingresá tus credenciales para acceder al sistema
          </p>
        </div>

        {/* Formulario */}
        <form onSubmit={handleSubmit(onSubmit)} className="p-8 space-y-5" noValidate>
          {serverError && (
            <div
              role="alert"
              className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm font-medium flex items-center gap-2.5"
            >
              <svg
                className="w-5 h-5 text-red-500 shrink-0"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
              <span>{serverError}</span>
            </div>
          )}

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="username" className="block text-sm font-semibold text-gray-700">
                Usuario
              </label>
            </div>
            <input
              id="username"
              type="text"
              maxLength={10}
              autoComplete="username"
              placeholder="Ingresá tu usuario"
              className={`w-full px-3.5 py-2.5 border rounded-lg text-sm focus:outline-none focus:ring-2 transition ${
                errors.username
                  ? 'border-red-400 focus:ring-red-500'
                  : 'border-gray-300 focus:ring-blue-500 focus:border-blue-500'
              }`}
              {...register('username', {
                validate: (val) => {
                  const trimmed = val ? val.trim() : '';
                  if (!trimmed) return 'Ingresá tu nombre de usuario';
                  if (trimmed.length > 10) return 'El usuario puede tener máximo 10 caracteres';
                  return true;
                },
              })}
            />
            {errors.username ? (
              <p className="mt-1 text-xs text-red-600 font-medium">{errors.username.message}</p>
            ) : (
              <p className="mt-1.5 text-xs text-gray-500">
                Distingue mayúsculas y minúsculas (máximo 10 caracteres).
              </p>
            )}
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="password" className="block text-sm font-semibold text-gray-700">
                Contraseña
              </label>
            </div>
            <div className="relative">
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                maxLength={10}
                autoComplete="current-password"
                placeholder="••••••••"
                className={`w-full px-3.5 py-2.5 pr-16 border rounded-lg text-sm focus:outline-none focus:ring-2 transition ${
                  errors.password
                    ? 'border-red-400 focus:ring-red-500'
                    : 'border-gray-300 focus:ring-blue-500 focus:border-blue-500'
                }`}
                {...register('password', {
                  required: 'Ingresá tu contraseña',
                  maxLength: {
                    value: 10,
                    message: 'La contraseña puede tener máximo 10 caracteres',
                  },
                })}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute inset-y-0 right-0 px-3 flex items-center text-gray-400 hover:text-gray-600 text-xs font-medium"
                aria-label={showPassword ? 'Ocultar clave' : 'Mostrar clave'}
              >
                {showPassword ? 'Ocultar' : 'Ver'}
              </button>
            </div>
            {errors.password ? (
              <p className="mt-1 text-xs text-red-600 font-medium">{errors.password.message}</p>
            ) : (
              <p className="mt-1.5 text-xs text-gray-500 leading-relaxed">
                Distingue mayúsculas y minúsculas. Requiere mínimo 1 mayúscula, 1 minúscula y 1
                número (máx. 10 caracteres).
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full py-2.5 px-4 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white font-semibold rounded-lg shadow transition text-sm flex items-center justify-center gap-2"
          >
            {isSubmitting ? 'Iniciando sesión...' : 'Iniciar sesión'}
          </button>
        </form>
      </div>
    </div>
  );
}
