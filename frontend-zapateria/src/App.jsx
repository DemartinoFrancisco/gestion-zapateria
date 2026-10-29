import { BrowserRouter, Routes, Route, NavLink, Navigate } from 'react-router-dom';
import Zapatos from './pages/Zapatos';
import Stock from './pages/Stock';
import Movimientos from './pages/Movimientos';
import Marcas from './pages/Marcas';
import Categorias from './pages/Categorias';

function App() {
  return (
    <BrowserRouter>
      <div className="min-h-screen bg-gray-100 flex">
        {/* Menú de Navegación Lateral */}
        <nav className="w-64 bg-gray-900 text-white min-h-screen p-4 shadow-lg shrink-0">
          <h2 className="text-2xl font-bold mb-8 text-center border-b border-gray-700 pb-4">
            Zapatería Admin
          </h2>
          <ul className="space-y-2">
            <li>
              <NavLink 
                to="/zapatos" 
                className={({ isActive }) =>
                  `flex items-center gap-2 px-4 py-2.5 rounded-lg transition font-medium text-sm ${
                    isActive 
                      ? 'bg-blue-600 text-white shadow' 
                      : 'text-gray-300 hover:bg-gray-800 hover:text-white'
                  }`
                }
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
                </svg>
                <span>Zapatos</span>
              </NavLink>
            </li>
            <li>
              <NavLink 
                to="/stock" 
                className={({ isActive }) =>
                  `flex items-center gap-2 px-4 py-2.5 rounded-lg transition font-medium text-sm ${
                    isActive 
                      ? 'bg-blue-600 text-white shadow' 
                      : 'text-gray-300 hover:bg-gray-800 hover:text-white'
                  }`
                }
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
                </svg>
                <span>Stock</span>
              </NavLink>
            </li>
            <li>
              <NavLink 
                to="/movimientos" 
                className={({ isActive }) =>
                  `flex items-center gap-2 px-4 py-2.5 rounded-lg transition font-medium text-sm ${
                    isActive 
                      ? 'bg-blue-600 text-white shadow' 
                      : 'text-gray-300 hover:bg-gray-800 hover:text-white'
                  }`
                }
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4" />
                </svg>
                <span>Movimientos</span>
              </NavLink>
            </li>
            <li>
              <NavLink 
                to="/marcas" 
                className={({ isActive }) =>
                  `flex items-center gap-2 px-4 py-2.5 rounded-lg transition font-medium text-sm ${
                    isActive 
                      ? 'bg-blue-600 text-white shadow' 
                      : 'text-gray-300 hover:bg-gray-800 hover:text-white'
                  }`
                }
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" />
                </svg>
                <span>Marcas</span>
              </NavLink>
            </li>
            <li>
              <NavLink 
                to="/categorias" 
                className={({ isActive }) =>
                  `flex items-center gap-2 px-4 py-2.5 rounded-lg transition font-medium text-sm ${
                    isActive 
                      ? 'bg-blue-600 text-white shadow' 
                      : 'text-gray-300 hover:bg-gray-800 hover:text-white'
                  }`
                }
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
                </svg>
                <span>Categorías</span>
              </NavLink>
            </li>
          </ul>
        </nav>
        
        {/* Contenido Principal donde se renderizan las pantallas */}
        <main className="flex-1 bg-gray-50 overflow-y-auto">
          <Routes>
            <Route path="/zapatos" element={<Zapatos />} />
            <Route path="/stock" element={<Stock />} />
            <Route path="/movimientos" element={<Movimientos />} />
            <Route path="/marcas" element={<Marcas />} />
            <Route path="/categorias" element={<Categorias />} />
            <Route path="/" element={<Navigate to="/zapatos" replace />} />
          </Routes>
        </main>
      </div>
    </BrowserRouter>
  );
}

export default App;
