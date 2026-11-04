import { useState, useEffect, useCallback, useRef, useId } from 'react';
import api from '../api/axiosConfig';

/**
 * Componente Reutilizable: SearchableAutocompleteInput
 * Input de texto con autocompletado en tiempo real,
 * navegación por teclado (ArrowDown / ArrowUp / Enter / Escape),
 * limita las sugerencias desplegables a un máximo estricto (3 por defecto)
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
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const containerRef = useRef(null);
  const debounceTimerRef = useRef(null);
  const abortControllerRef = useRef(null);
  const listboxId = useId();
  const inputId = useId();

  const fetchSuggestions = useCallback(
    async (queryText) => {
      if (!endpoint || disabled) return;

      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
      const controller = new AbortController();
      abortControllerRef.current = controller;

      setLoadingSuggestions(true);
      try {
        const term = (queryText || '').trim();
        const params = {
          limit: maxSuggestions > 0 ? Math.max(maxSuggestions, 20) : 20,
          ...(queryParams || {}),
          ...(term ? { search: term } : {}),
        };

        const res = await api.get(endpoint, {
          params,
          signal: controller.signal,
        });

        const list = Array.isArray(res.data) ? res.data : res.data?.data || [];
        const termLower = term.toLowerCase();

        // Respaldo defensivo en caso de mocks locales que ignoren params.search o params.activa
        const activeFiltered =
          queryParams?.activa !== undefined
            ? list.filter((item) => item?.activa === undefined || item.activa === queryParams.activa)
            : list;

        const filtered = termLower
          ? activeFiltered.filter((item) => {
              const nameVal = item?.[nameField] ? String(item[nameField]).toLowerCase() : '';
              const idVal = item?.[idField] !== undefined ? String(item[idField]) : '';
              const brandVal = item?.marcas?.nombre_marca ? String(item.marcas.nombre_marca).toLowerCase() : '';
              const catVal = item?.categorias?.nombre_categoria
                ? String(item.categorias.nombre_categoria).toLowerCase()
                : '';
              return (
                nameVal.includes(termLower) ||
                idVal.includes(termLower) ||
                brandVal.includes(termLower) ||
                catVal.includes(termLower)
              );
            })
          : activeFiltered;

        const topItems = filtered.slice(0, maxSuggestions).map((item) => {
          const rawName = item?.[nameField] ?? '';
          const formatted = formatOptionLabel ? formatOptionLabel(item) : rawName;
          return {
            id: item?.[idField],
            name: String(rawName),
            displayLabel: formatted,
            extra: item?.marcas?.nombre_marca ? `Marca: ${item.marcas.nombre_marca}` : null,
            raw: item,
          };
        });

        if (abortControllerRef.current === controller) {
          setSuggestions(topItems);
          setHighlightedIndex(-1);
        }
      } catch (err) {
        if (err.name !== 'CanceledError' && err.code !== 'ERR_CANCELED') {
          console.error(`Error al consultar sugerencias en ${endpoint}:`, err);
        }
      } finally {
        if (abortControllerRef.current === controller) {
          setLoadingSuggestions(false);
        }
      }
    },
    [endpoint, queryParams, disabled, idField, nameField, maxSuggestions, formatOptionLabel],
  );

  useEffect(() => {
    function handleClickOutside(event) {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setIsOpen(false);
        setHighlightedIndex(-1);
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
    setHighlightedIndex(-1);
  };

  const handleClear = (e) => {
    e.stopPropagation();
    if (onSelect) onSelect({ id: '', name: '', item: null });
    if (onTextChange) onTextChange('');
    setIsOpen(false);
    setHighlightedIndex(-1);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Escape') {
      if (isOpen) {
        e.stopPropagation();
        setIsOpen(false);
        setHighlightedIndex(-1);
      }
      return;
    }

    if (!isOpen || suggestions.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIndex((prev) => (prev < suggestions.length - 1 ? prev + 1 : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIndex((prev) => (prev > 0 ? prev - 1 : suggestions.length - 1));
    } else if (e.key === 'Enter' && highlightedIndex >= 0 && highlightedIndex < suggestions.length) {
      e.preventDefault();
      handleSelectOption(suggestions[highlightedIndex]);
    }
  };

  return (
    <div className="relative" ref={containerRef}>
      {label && (
        <div className="flex items-center justify-between mb-1">
          <label
            htmlFor={inputId}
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
          id={inputId}
          type="text"
          autoComplete="off"
          disabled={disabled}
          value={disabled ? '' : textValue}
          placeholder={disabled ? disabledPlaceholder : placeholder}
          aria-autocomplete="list"
          aria-expanded={isOpen && !disabled}
          aria-controls={isOpen && !disabled ? listboxId : undefined}
          aria-activedescendant={
            isOpen && highlightedIndex >= 0 && suggestions[highlightedIndex]
              ? `${listboxId}-opt-${suggestions[highlightedIndex].id}`
              : undefined
          }
          onFocus={handleFocus}
          onChange={handleInputChange}
          onKeyDown={handleKeyDown}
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

      {/* Menú Desplegable con un MÁXIMO de sugerencias */}
      {isOpen && !disabled && (
        <div
          id={listboxId}
          role="listbox"
          className="absolute z-50 mt-1 w-full bg-white rounded-lg shadow-xl border border-gray-200 max-h-56 overflow-y-auto py-1"
        >
          {optionalLabel && (idValue || textValue) && (
            <div
              role="option"
              aria-selected={false}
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
            suggestions.map((opt, idx) => {
              const normalizedText = (textValue || '').trim().toLowerCase();
              const isSelected =
                Boolean(idValue && String(opt.id) === String(idValue)) ||
                Boolean(
                  normalizedText &&
                    (opt.name?.toLowerCase() === normalizedText ||
                      opt.displayLabel?.toLowerCase() === normalizedText),
                );
              const isHighlighted = idx === highlightedIndex;

              return (
                <div
                  id={`${listboxId}-opt-${opt.id}`}
                  role="option"
                  aria-selected={isSelected || isHighlighted}
                  key={opt.id}
                  onClick={() => handleSelectOption(opt)}
                  onMouseEnter={() => setHighlightedIndex(idx)}
                  className={`px-3.5 py-2 text-xs cursor-pointer flex items-center justify-between transition-colors ${
                    isSelected
                      ? 'bg-blue-50 text-blue-700 font-semibold'
                      : isHighlighted
                        ? 'bg-gray-100 text-gray-900'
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
