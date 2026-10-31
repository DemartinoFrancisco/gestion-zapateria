import { useState, useEffect, useCallback, useRef } from 'react';
import api from '../api/axiosConfig';

/**
 * Componente Reutilizable: SearchableAutocompleteInput
 * Input de texto con autocompletado en tiempo real,
 * limita las sugerencias desplegables a un máximo estricto de 3 resultados (o maxSuggestions)
 * y almacena el ID numérico correspondiente para la petición HTTP.
 */
export default function SearchableAutocompleteInput({
  label,
  required = false,
  endpoint,
  queryParams = null,
  idField = 'id',
  nameField = 'name',
  idValue = '',
  textValue = '',
  onSelect,
  onTextChange,
  placeholder = 'Buscar...',
  emptyMessage = 'No se encontraron resultados para',
  error = null,
  disabled = false,
  disabledPlaceholder = 'Opción bloqueada...',
  optionalLabel = null,
  maxSuggestions = 3,
  formatOptionLabel = null,
  badge = null,
  size = 'md', // 'sm' para barra de filtros, 'md' para modales
  labelClassName = null,
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [suggestions, setSuggestions] = useState([]);
  const [loadingSuggestions, setLoadingSuggestions] = useState(false);
  const containerRef = useRef(null);
  const debounceTimerRef = useRef(null);
  const abortControllerRef = useRef(null);

  const fetchSuggestions = useCallback(
    async (queryText) => {
      if (!endpoint || disabled) return;

      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
      abortControllerRef.current = new AbortController();

      setLoadingSuggestions(true);
      try {
        const term = (queryText || '').trim();
        const params = {
          limit: 100,
          ...(queryParams || {}),
          ...(term && endpoint.includes('/zapatos') ? { search: term } : {}),
        };

        const res = await api.get(endpoint, {
          params,
          signal: abortControllerRef.current.signal,
        });

        const list = Array.isArray(res.data) ? res.data : res.data?.data || [];
        const termLower = term.toLowerCase();

        const filtered = termLower
          ? list.filter((item) => {
              const nameVal = item[nameField] ? String(item[nameField]).toLowerCase() : '';
              const idVal = item[idField] !== undefined ? String(item[idField]) : '';
              const brandVal = item.marcas?.nombre_marca ? String(item.marcas.nombre_marca).toLowerCase() : '';
              const catVal = item.categorias?.nombre_categoria ? String(item.categorias.nombre_categoria).toLowerCase() : '';
              return (
                nameVal.includes(termLower) ||
                idVal.includes(termLower) ||
                brandVal.includes(termLower) ||
                catVal.includes(termLower)
              );
            })
          : list;

        // Limitar a un máximo estricto de 3 sugerencias en el menú
        const top3 = filtered.slice(0, maxSuggestions).map((item) => {
          const formatted = formatOptionLabel ? formatOptionLabel(item) : item[nameField];
          return {
            id: item[idField],
            name: item[nameField],
            displayLabel: formatted,
            extra: item.marcas?.nombre_marca ? `Marca: ${item.marcas.nombre_marca}` : null,
            raw: item,
          };
        });

        setSuggestions(top3);
      } catch (err) {
        if (err.name !== 'CanceledError' && err.code !== 'ERR_CANCELED') {
          console.error(`Error al consultar sugerencias en ${endpoint}:`, err);
        }
      } finally {
        setLoadingSuggestions(false);
      }
    },
    [endpoint, queryParams, disabled, idField, nameField, maxSuggestions, formatOptionLabel]
  );

  useEffect(() => {
    function handleClickOutside(event) {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    return () => {
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
      if (abortControllerRef.current) abortControllerRef.current.abort();
    };
  }, []);

  const handleInputChange = (e) => {
    if (disabled) return;
    const val = e.target.value;
    if (onTextChange) onTextChange(val);
    setIsOpen(true);

    // Si ya había un ID numérico seleccionado y el usuario tipea de nuevo, se desvincula el ID
    if (idValue) {
      if (onSelect) onSelect({ id: '', name: val, item: null });
    }

    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }

    debounceTimerRef.current = setTimeout(() => {
      fetchSuggestions(val);
    }, 150);
  };

  const handleFocus = () => {
    if (disabled) return;
    setIsOpen(true);
    fetchSuggestions(textValue);
  };

  const handleToggle = () => {
    if (disabled) return;
    const nextState = !isOpen;
    setIsOpen(nextState);
    if (nextState) {
      fetchSuggestions(textValue);
    }
  };

  const handleSelectOption = (opt) => {
    if (opt && opt.id !== undefined && opt.id !== '') {
      const numId = Number(opt.id);
      if (onSelect) onSelect({ id: numId, name: opt.displayLabel || opt.name, item: opt.raw });
      if (onTextChange) onTextChange(opt.displayLabel || opt.name);
    } else {
      if (onSelect) onSelect({ id: '', name: '', item: null });
      if (onTextChange) onTextChange('');
    }
    setIsOpen(false);
  };

  const handleClear = (e) => {
    e.stopPropagation();
    if (onSelect) onSelect({ id: '', name: '', item: null });
    if (onTextChange) onTextChange('');
    setIsOpen(false);
  };

  return (
    <div className="relative" ref={containerRef}>
      {label && (
        <div className="flex items-center justify-between mb-1">
          <label
            className={
              labelClassName ||
              (size === 'sm'
                ? 'block text-xs font-semibold text-gray-700'
                : 'block text-sm font-semibold text-gray-700')
            }
          >
            {label} {required && <span className="text-red-500">*</span>}
          </label>
          {badge && (
            <span className="text-[10px] font-medium text-blue-600 bg-blue-50 px-1.5 py-0.5 rounded border border-blue-100">
              {badge}
            </span>
          )}
        </div>
      )}

      <div className="relative">
        <input
          type="text"
          autoComplete="off"
          disabled={disabled}
          value={disabled ? '' : textValue}
          placeholder={disabled ? disabledPlaceholder : placeholder}
          onFocus={handleFocus}
          onChange={handleInputChange}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              setIsOpen(false);
            }
          }}
          className={`w-full pl-3 pr-14 py-2 border rounded-lg text-sm text-gray-800 placeholder-gray-400 focus:outline-none focus:ring-2 transition ${
            error
              ? 'border-red-500 focus:ring-red-200'
              : 'border-gray-300 focus:ring-blue-200 focus:border-blue-600'
          } ${
            disabled
              ? 'border-gray-200 bg-gray-100 text-gray-400 cursor-not-allowed italic'
              : 'bg-white cursor-text'
          }`}
        />

        {/* Botones de acción: Limpiar y Desplegar Flecha */}
        <div className="absolute inset-y-0 right-0 pr-2 flex items-center gap-1">
          {textValue && !disabled && (
            <button
              type="button"
              onClick={handleClear}
              className="text-gray-400 hover:text-gray-600 p-1 rounded-full hover:bg-gray-100 cursor-pointer transition"
              title="Limpiar"
            >
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          )}

          <button
            type="button"
            disabled={disabled}
            onClick={handleToggle}
            className={`p-1 transition ${
              disabled ? 'text-gray-300 cursor-not-allowed' : 'text-gray-400 hover:text-gray-600 cursor-pointer'
            }`}
            tabIndex={-1}
            title={isOpen ? 'Cerrar sugerencias' : 'Ver sugerencias'}
          >
            <svg
              className={`w-4 h-4 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`}
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
            </svg>
          </button>
        </div>
      </div>

      {/* Menú Desplegable con un MÁXIMO de 3 sugerencias */}
      {isOpen && !disabled && (
        <div className="absolute z-50 mt-1 w-full bg-white rounded-lg shadow-xl border border-gray-200 max-h-56 overflow-y-auto py-1">
          {optionalLabel && (idValue || textValue) && (
            <div
              onClick={() => handleSelectOption(null)}
              className="px-3.5 py-1.5 text-xs cursor-pointer text-gray-500 hover:bg-gray-100 border-b border-gray-100 flex items-center justify-between transition-colors italic"
            >
              <span>{optionalLabel}</span>
              <svg className="w-3.5 h-3.5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </div>
          )}

          {loadingSuggestions ? (
            <div className="px-4 py-3 text-xs text-gray-500 text-center italic flex items-center justify-center gap-2">
              <div className="w-3.5 h-3.5 border-2 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
              <span>Consultando sugerencias...</span>
            </div>
          ) : suggestions.length === 0 ? (
            <div className="px-4 py-3 text-xs text-gray-500 text-center italic">
              {emptyMessage} "{textValue}"
            </div>
          ) : (
            suggestions.map((opt) => {
              const isSelected =
                (idValue && String(opt.id) === String(idValue)) ||
                (textValue &&
                  (opt.name.toLowerCase() === textValue.trim().toLowerCase() ||
                    opt.displayLabel?.toLowerCase() === textValue.trim().toLowerCase()));

              return (
                <div
                  key={opt.id}
                  onClick={() => handleSelectOption(opt)}
                  className={`px-3.5 py-2 text-xs cursor-pointer flex items-center justify-between transition-colors ${
                    isSelected
                      ? 'bg-blue-50 text-blue-700 font-semibold'
                      : 'text-gray-700 hover:bg-gray-100'
                  }`}
                >
                  <div className="flex flex-col truncate pr-2">
                    <span className="truncate font-medium">{opt.displayLabel || opt.name}</span>
                    {opt.extra && !opt.displayLabel?.includes(' - ') && (
                      <span className="text-[11px] text-gray-400">{opt.extra}</span>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 ml-2 shrink-0">
                    <span className="text-[11px] text-gray-400 font-mono">
                      (ID: {opt.id})
                    </span>
                    {isSelected && (
                      <svg className="w-3.5 h-3.5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
                      </svg>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {error && (
        <p className="text-xs text-red-600 mt-1 font-medium">
          {error}
        </p>
      )}
    </div>
  );
}

