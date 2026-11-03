import { Suspense, lazy } from 'react';
import {
  BrowserRouter,
  Routes,
  Route,
  NavLink,
  Navigate,
  Link,
  useLocation,
} from 'react-router-dom';
import ErrorBoundary from './components/ErrorBoundary';

const Zapatos = lazy(() => import('./pages/Zapatos'));
const Stock = lazy(() => import('./pages/Stock'));
const Movimientos = lazy(() => import('./pages/Movimientos'));
const Marcas = lazy(() => import('./pages/Marcas'));
const Categorias = lazy(() => import('./pages/Categorias'));

const NAV_ITEMS = [
  {
    to: '/zapatos',
    label: 'Zapatos',
    iconPath: 'M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z',
  },
  {
    to: '/stock',
    label: 'Stock',
    iconPath: 'M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4',
  },
  {
    to: '/movimientos',
    label: 'Movimientos',
    iconPath: 'M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4',
  },
  {
    to: '/marcas',
    label: 'Marcas',
    iconPath:
      'M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z',
  },
  {
    to: '/categorias',
    label: 'Categorías',
    iconPath:
      'M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10',
  },
];

function PageLoader() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="min-h-[50vh] flex items-center justify-center p-6 text-gray-500 text-sm font-medium"
    >
      Cargando sección...
    </div>
  );
}

function NotFoundPage() {
  return (
    <div className="min-h-[60vh] flex items-center justify-center p-6">
      <div className="bg-white border border-gray-200 rounded-xl shadow-sm max-w-md w-full p-8 text-center">
        <span className="inline-block px-3 py-1 rounded-full bg-gray-100 text-gray-700 text-xs font-bold tracking-wider mb-3">
          ERROR 404
        </span>
        <h1 className="text-xl font-bold text-gray-900 mb-2">Página no encontrada</h1>
        <p className="text-sm text-gray-600 mb-6">
          La dirección que intentaste abrir no existe dentro del panel de administración.
        </p>
        <Link
          to="/zapatos"
          className="inline-flex items-center justify-center px-4 py-2.5 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 transition"
        >
          Volver al catálogo de Zapatos
        </Link>
      </div>
    </div>
  );
}

export function AppShell() {
  const location = useLocation();

  return (
    <div className="min-h-screen bg-gray-100 flex">
      {/* Menú de Navegación Lateral */}
      <nav
        aria-label="Navegación principal"
        className="w-64 bg-gray-900 text-white min-h-screen p-4 shadow-lg shrink-0"
      >
        <h2 className="text-2xl font-bold mb-8 text-center border-b border-gray-700 pb-4">
          Zapatería Admin
        </h2>
        <ul className="space-y-2">
          {NAV_ITEMS.map(({ to, label, iconPath }) => (
            <li key={to}>
              <NavLink
                to={to}
                className={({ isActive }) =>
                  `flex items-center gap-2 px-4 py-2.5 rounded-lg transition font-medium text-sm ${
                    isActive
                      ? 'bg-blue-600 text-white shadow'
                      : 'text-gray-300 hover:bg-gray-800 hover:text-white'
                  }`
                }
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="2"
                    d={iconPath}
                  />
                </svg>
                <span>{label}</span>
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>

      {/* Contenido Principal donde se renderizan las pantallas */}
      <main className="flex-1 bg-gray-50 overflow-y-auto">
        <ErrorBoundary key={location.pathname}>
          <Suspense fallback={<PageLoader />}>
            <Routes>
              <Route path="/zapatos" element={<Zapatos />} />
              <Route path="/stock" element={<Stock />} />
              <Route path="/movimientos" element={<Movimientos />} />
              <Route path="/marcas" element={<Marcas />} />
              <Route path="/categorias" element={<Categorias />} />
              <Route path="/" element={<Navigate to="/zapatos" replace />} />
              <Route path="*" element={<NotFoundPage />} />
            </Routes>
          </Suspense>
        </ErrorBoundary>
      </main>
    </div>
  );
}

function App() {
  return (
    <BrowserRouter>
      <AppShell />
    </BrowserRouter>
  );
}

export default App;
