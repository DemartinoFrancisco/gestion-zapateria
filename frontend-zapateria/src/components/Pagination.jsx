/**
 * Componente Reutilizable: Pagination
 * Unifica el diseño de paginación en todas las tablas del sistema.
 * - Selector "Mostrar X registros por página"
 * - Contador "Total: X registros"
 * - Botones "Anterior" y "Siguiente" con indicador "Página X de Y"
 */
export default function Pagination({
  currentPage = 1,
  totalPages = 1,
  itemsPerPage = 10,
  onPageChange,
  onLimitChange,
  disabled = false,
  limitOptions = [10, 20, 50, 100],
}) {
  const safeTotalPages = Math.max(1, totalPages || 1);
  const isFirstPage = currentPage <= 1;
  const isLastPage = currentPage >= safeTotalPages;

  const handlePrev = () => {
    if (!isFirstPage && !disabled && onPageChange) {
      onPageChange(currentPage - 1);
    }
  };

  const handleNext = () => {
    if (!isLastPage && !disabled && onPageChange) {
      onPageChange(currentPage + 1);
    }
  };

  const handleLimitSelect = (e) => {
    const val = Number(e.target.value);
    if (onLimitChange) {
      onLimitChange(val);
    }
  };

  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 px-6 py-4 border-t border-gray-200 bg-gray-50/50">
      {/* Selector de límite por página y total de registros */}
      <div className="flex items-center gap-2 text-xs text-gray-500">
        <span>Mostrar</span>
        <select
          value={itemsPerPage}
          onChange={handleLimitSelect}
          disabled={disabled}
          className="border border-gray-300 rounded px-2 py-1 bg-white text-xs text-gray-700 focus:outline-none focus:ring-1 focus:ring-blue-500 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {limitOptions.map((opt) => (
            <option key={opt} value={opt}>
              {opt}
            </option>
          ))}
        </select>
        <span>registros por página</span>
      </div>

      {/* Navegación Anterior / Siguiente con Página X de Y */}
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={handlePrev}
          disabled={isFirstPage || disabled}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition cursor-pointer shadow-xs"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 19l-7-7 7-7" />
          </svg>
          <span>Anterior</span>
        </button>

        <span className="text-sm font-medium text-gray-600">
          Página <span className="font-semibold text-gray-800">{currentPage}</span> de{' '}
          <span className="font-semibold text-gray-800">{safeTotalPages}</span>
        </span>

        <button
          type="button"
          onClick={handleNext}
          disabled={isLastPage || disabled}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition cursor-pointer shadow-xs"
        >
          <span>Siguiente</span>
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5l7 7-7 7" />
          </svg>
        </button>
      </div>
    </div>
  );
}

