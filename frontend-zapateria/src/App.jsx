import { BrowserRouter, Routes, Route, NavLink, Navigate } from 'react-router-dom';
import Marcas from './pages/Marcas';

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
            {/* Las demás rutas (Categorías, Zapatos) las iremos agregando acá */}
          </ul>
        </nav>
        
        {/* Contenido Principal donde se renderizan las pantallas */}
        <main className="flex-1 bg-gray-50 overflow-y-auto">
          <Routes>
            <Route path="/marcas" element={<Marcas />} />
            <Route path="/" element={<Navigate to="/marcas" replace />} />
          </Routes>
        </main>
      </div>
    </BrowserRouter>
  );
}

export default App;