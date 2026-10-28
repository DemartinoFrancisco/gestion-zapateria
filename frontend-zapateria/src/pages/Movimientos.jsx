import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import api from '../api/axiosConfig';

// ─────────────────────────────────────────────────────────────────────────────
// Formateadores auxiliares
// ─────────────────────────────────────────────────────────────────────────────
function formatTalle(valor) {
  if (valor === null || valor === undefined || valor === '') return '—';
  const num = Number(valor);
  if (isNaN(num)) return String(valor);
  return num % 1 === 0 ? num.toString() : num.toFixed(1);
}

function formatFechaHora(fechaStr) {
  if (!fechaStr) return '—';
  try {
    const d = new Date(fechaStr);
    if (isNaN(d.getTime())) return fechaStr;
    const dia = String(d.getDate()).padStart(2, '0');
    const mes = String(d.getMonth() + 1).padStart(2, '0');
    const anio = d.getFullYear();
    const hora = String(d.getHours()).padStart(2, '0');
    const min = String(d.getMinutes()).padStart(2, '0');
    return `${dia}/${mes}/${anio} ${hora}:${min} hs`;
  } catch {
    return fechaStr;
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Componente: SearchableFilterInput
// Input de texto con autocompletado en tiempo real que consulta al backend al tipear,
// limita las sugerencias a un máximo de 3 resultados
// y gestiona el guardado del ID numérico para el filtro dependiente.
// ─────────────────────────────────────────────────────────────────────────────
function SearchableFilterInput({
  label,
  required = false,
  endpoint = null,
  queryParams = null,
  idField = 'id',
  nameField = 'name',
  options = [],
  idValue = '',
  textValue = '',
  onSelect,
  onTextChange,
  placeholder = 'Buscar...',
  disabledPlaceholder = 'Seleccioná primero una marca...',
  emptyMessage = 'No se encontraron resultados para',
  disabled = false,
  optionalLabel = 'Ver todos / Quitar filtro',
  maxSuggestions = 3,
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [suggestions, setSuggestions] = useState([]);
  const [loadingSuggestions, setLoadingSuggestions] = useState(false);
  const containerRef = useRef(null);
  const debounceTimerRef = useRef(null);
  const abortControllerRef = useRef(null);

  // Consulta al backend y filtra hasta un máximo de 3 sugerencias
  const fetchSuggestions = useCallback(
    async (queryText) => {
      if (!endpoint || disabled) return;

      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
      abortControllerRef.current = new AbortController();

      setLoadingSuggestions(true);
      try {
        const params = {
          limit: 100,
          ...(queryParams || {}),
        };

        const res = await api.get(endpoint, {
          params,
          signal: abortControllerRef.current.signal,
        });

        const list = Array.isArray(res.data) ? res.data : res.data?.data || [];
        const term = (queryText || '').trim().toLowerCase();

        const filtered = term
          ? list.filter((item) => {
              const nameVal = item[nameField] ? String(item[nameField]).toLowerCase() : '';
              const idVal = item[idField] !== undefined ? String(item[idField]) : '';
              return nameVal.includes(term) || idVal.includes(term);
            })
          : list;

        // Limitar a un máximo de 3 resultados
        const top3 = filtered.slice(0, maxSuggestions).map((item) => ({
          id: item[idField],
          name: item[nameField],
          extra: item.marcas?.nombre_marca ? `Marca: ${item.marcas.nombre_marca}` : null,
        }));

        setSuggestions(top3);
      } catch (err) {
        if (err.name !== 'CanceledError' && err.code !== 'ERR_CANCELED') {
          console.error(`Error al consultar ${endpoint}:`, err);
        }
      } finally {
        setLoadingSuggestions(false);
      }
    },
    [endpoint, queryParams, disabled, idField, nameField, maxSuggestions]
  );

  const localFilteredOptions = useMemo(() => {
    if (endpoint) return [];
    const term = (textValue || '').trim().toLowerCase();
    const filtered = !term
      ? options
      : options.filter((opt) => {
          const matchName = opt.name?.toLowerCase().includes(term);
          const matchId = String(opt.id).includes(term);
          return matchName || matchId;
        });
    return filtered.slice(0, maxSuggestions);
  }, [endpoint, options, textValue, maxSuggestions]);

  const activeOptions = endpoint ? suggestions : localFilteredOptions;

  // Manejo de clic fuera del componente para cerrar el menú desplegable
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
    onTextChange(val);
    setIsOpen(true);

    if (idValue) {
      onSelect({ id: '', name: val });
    }

    if (endpoint) {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
      debounceTimerRef.current = setTimeout(() => {
        fetchSuggestions(val);
      }, 150);
    }
  };

  const handleFocus = () => {
    if (disabled) return;
    setIsOpen(true);
    if (endpoint) {
      fetchSuggestions(textValue);
    }
  };

  const handleToggle = () => {
    if (disabled) return;
    const nextState = !isOpen;
    setIsOpen(nextState);
    if (nextState && endpoint) {
      fetchSuggestions(textValue);
    }
  };

  const handleSelectOption = (opt) => {
    if (opt && opt.id !== undefined && opt.id !== '') {
      onSelect({ id: Number(opt.id), name: opt.name });
    } else {
      onSelect({ id: '', name: '' });
    }
    setIsOpen(false);
  };

  const handleClear = (e) => {
    e.stopPropagation();
    onSelect({ id: '', name: '' });
    onTextChange('');
    setIsOpen(false);
  };

  return (
    <div className="relative" ref={containerRef}>
      <label className="block text-xs font-semibold text-gray-700 mb-1">
        {label} {required && <span className="text-red-500">*</span>}
      </label>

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
          className={`w-full pl-3 pr-14 py-2 border rounded-lg text-sm text-gray-800 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-200 focus:border-blue-600 transition ${
            disabled
              ? 'border-gray-200 bg-gray-100 text-gray-400 cursor-not-allowed italic'
              : 'border-gray-300 bg-white cursor-text'
          }`}
        />

        {/* Botones de acción: Limpiar y Flecha */}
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

      {/* Menú Desplegable con opciones filtradas (Máximo 3 sugerencias) */}
      {isOpen && !disabled && (
        <div className="absolute z-50 mt-1 w-full bg-white rounded-lg shadow-xl border border-gray-200 max-h-56 overflow-y-auto py-1">
          {/* Opción de deselección rápida */}
          {(idValue || textValue) && (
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
          ) : activeOptions.length === 0 ? (
            <div className="px-4 py-3 text-xs text-gray-500 text-center italic">
              {emptyMessage} "{textValue}"
            </div>
          ) : (
            activeOptions.map((opt) => {
              const isSelected =
                (idValue && String(opt.id) === String(idValue)) ||
                (textValue && opt.name.toLowerCase() === textValue.trim().toLowerCase());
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
                    <span className="truncate font-medium">{opt.name}</span>
                    {opt.extra && (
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
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Pantalla Principal: Movimientos (Historial Inmutable de Auditoría)
// ─────────────────────────────────────────────────────────────────────────────
export default function Movimientos() {
  // Catálogos auxiliares
  const [marcasList, setMarcasList] = useState([]);
  const [categoriasList, setCategoriasList] = useState([]);
  const [zapatosList, setZapatosList] = useState([]);

  // Talles disponibles para el modelo seleccionado en el filtro de búsqueda
  const [filterTalles, setFilterTalles] = useState([]);
  const [loadingFilterTalles, setLoadingFilterTalles] = useState(false);

  // Estado del listado de movimientos
  const [movimientosList, setMovimientosList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState(null);

  // Paginación
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [serverLastPage, setServerLastPage] = useState(null);

  // Toast flotante de notificaciones
  const [toast, setToast] = useState(null);

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => {
      setToast(null);
    }, 4500);
  };

  // ───────────────────────────────────────────────────────────────────────────
  // Estados de Filtros de Búsqueda
  // Guarda tanto el ID como el texto para permitir búsquedas por texto parcial
  // ───────────────────────────────────────────────────────────────────────────
  const [formFilters, setFormFilters] = useState({
    id_marca: '',
    marcaText: '',
    id_categoria: '',
    categoriaText: '',
    id_modelo: '',
    modeloText: '',
    id_inventario: '', // Talle específico del modelo
    fechaDesde: '',
    fechaHasta: '',
    tipo: '', // '' | 'INGRESO' | 'SALIDA'
  });

  const [appliedFilters, setAppliedFilters] = useState({
    id_marca: '',
    marcaText: '',
    id_categoria: '',
    categoriaText: '',
    id_modelo: '',
    modeloText: '',
    id_inventario: '',
    fechaDesde: '',
    fechaHasta: '',
    tipo: '',
  });

  // ───────────────────────────────────────────────────────────────────────────
  // Estado del Modal "Registrar Movimiento"
  // Implementa Embudo Obligatorio: Marca (Paso inicial) -> Modelo (Dependiente)
  // ───────────────────────────────────────────────────────────────────────────
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalForm, setModalForm] = useState({
    id_marca: '',
    marcaText: '',
    id_modelo: '',
    modeloText: '',
    id_inventario: '',
    tipo: 'INGRESO',
    cantidad: 1,
    observacion: '',
  });
  const [modalTalles, setModalTalles] = useState([]);
  const [loadingModalTalles, setLoadingModalTalles] = useState(false);
  const [modalSubmitting, setModalSubmitting] = useState(false);
  const [modalError, setModalError] = useState('');

  // ───────────────────────────────────────────────────────────────────────────
  // Consulta de Movimientos al Backend (Axios)
  // Lógica de Petición por Endpoints según filtros:
  // 1. Talle específico (id_inventario) -> GET /movimientos/inventario/{id_inventario}
  // 2. Modelo (id_modelo o match)       -> GET /movimientos/modelo/{id_modelo}
  // 3. Categoría (id_categoria o match) -> GET /movimientos/categoria/{id_categoria}
  // 4. Marca (id_marca o match)         -> GET /movimientos/marca/{id_marca}
  // 5. General                          -> GET /movimientos (con params de paginación/fechas/tipo)
  // ───────────────────────────────────────────────────────────────────────────
  const fetchMovimientos = useCallback(
    async (filtersToUse = appliedFilters, pageToFetch = 1, limitToUse = pageSize) => {
      try {
        setLoading(true);
        setFetchError(null);

        let response;
        let isServerPaginated = false;

        // Resolver posible ID a partir de texto incompleto si el usuario no hizo clic en la opción
        let targetMarcaId = filtersToUse.id_marca;
        if (!targetMarcaId && filtersToUse.marcaText && filtersToUse.marcaText.trim() !== '') {
          const term = filtersToUse.marcaText.trim().toLowerCase();
          const match =
            marcasList.find((m) => m.nombre_marca.toLowerCase() === term) ||
            marcasList.find((m) => m.nombre_marca.toLowerCase().includes(term));
          if (match) targetMarcaId = match.id_marca;
        }

        let targetCategoriaId = filtersToUse.id_categoria;
        if (!targetCategoriaId && filtersToUse.categoriaText && filtersToUse.categoriaText.trim() !== '') {
          const term = filtersToUse.categoriaText.trim().toLowerCase();
          const match =
            categoriasList.find((c) => c.nombre_categoria.toLowerCase() === term) ||
            categoriasList.find((c) => c.nombre_categoria.toLowerCase().includes(term));
          if (match) targetCategoriaId = match.id_categoria;
        }

        let targetModeloId = filtersToUse.id_modelo;
        if (!targetModeloId && filtersToUse.modeloText && filtersToUse.modeloText.trim() !== '') {
          const term = filtersToUse.modeloText.trim().toLowerCase();
          const match =
            zapatosList.find((z) => z.nombre_modelo.toLowerCase() === term) ||
            zapatosList.find((z) => z.nombre_modelo.toLowerCase().includes(term));
          if (match) targetModeloId = match.id_modelo;
        }

        if (filtersToUse.id_inventario) {
          // Endpoint: GET /movimientos/inventario/{id_inventario}
          response = await api.get(`/movimientos/inventario/${filtersToUse.id_inventario}`);
        } else if (targetModeloId) {
          // Endpoint: GET /movimientos/modelo/{id_modelo}
          response = await api.get(`/movimientos/modelo/${targetModeloId}`);
        } else if (targetCategoriaId) {
          // Endpoint: GET /movimientos/categoria/{id_categoria}
          response = await api.get(`/movimientos/categoria/${targetCategoriaId}`);
        } else if (targetMarcaId) {
          // Endpoint: GET /movimientos/marca/{id_marca}
          response = await api.get(`/movimientos/marca/${targetMarcaId}`);
        } else {
          // Endpoint: GET /movimientos (listado general con paginación y filtros nativos)
          const params = {
            page: Number(pageToFetch),
            limit: Number(limitToUse),
          };
          if (filtersToUse.fechaDesde) params.fechaDesde = filtersToUse.fechaDesde;
          if (filtersToUse.fechaHasta) params.fechaHasta = filtersToUse.fechaHasta;
          if (filtersToUse.tipo) params.tipo = filtersToUse.tipo;

          response = await api.get('/movimientos', { params });

          if (response.data?.meta?.lastPage) {
            isServerPaginated = true;
            setServerLastPage(response.data.meta.lastPage);
          }
        }

        const rawData = Array.isArray(response.data)
          ? response.data
          : response.data?.data || [];

        setMovimientosList(rawData);
        setCurrentPage(pageToFetch);

        if (!isServerPaginated) {
          setServerLastPage(null);
        }
      } catch (err) {
        console.error('Error al consultar movimientos:', err);
        const msg =
          err.response?.data?.message ||
          'No se pudo conectar con el servidor para obtener los movimientos.';
        setFetchError(Array.isArray(msg) ? msg.join(', ') : msg);
        setMovimientosList([]);
      } finally {
        setLoading(false);
      }
    },
    [appliedFilters, pageSize, marcasList, categoriasList, zapatosList]
  );

  // Carga inicial: catálogos auxiliares y primer página de movimientos
  useEffect(() => {
    let isCancelled = false;

    async function loadInitial() {
      try {
        setLoading(true);
        setFetchError(null);

        const [resMarcas, resCategorias, resZapatos, resMovimientos] = await Promise.all([
          api.get('/marcas?limit=100'),
          api.get('/categorias?limit=100'),
          api.get('/zapatos?limit=100'),
          api.get('/movimientos', { params: { page: 1, limit: 10 } }),
        ]);

        if (!isCancelled) {
          const marcas = Array.isArray(resMarcas.data)
            ? resMarcas.data
            : resMarcas.data?.data || [];
          const categorias = Array.isArray(resCategorias.data)
            ? resCategorias.data
            : resCategorias.data?.data || [];
          const zapatos = Array.isArray(resZapatos.data)
            ? resZapatos.data
            : resZapatos.data?.data || [];

          setMarcasList(marcas);
          setCategoriasList(categorias);
          setZapatosList(zapatos);

          const movData = Array.isArray(resMovimientos.data)
            ? resMovimientos.data
            : resMovimientos.data?.data || [];
          setMovimientosList(movData);
          if (resMovimientos.data?.meta?.lastPage) {
            setServerLastPage(resMovimientos.data.meta.lastPage);
          }
          setCurrentPage(1);
        }
      } catch (err) {
        if (!isCancelled) {
          console.error('Error al cargar datos iniciales de movimientos:', err);
          setFetchError('No se pudo conectar con el servidor para obtener los movimientos.');
        }
      } finally {
        if (!isCancelled) {
          setLoading(false);
        }
      }
    }

    loadInitial();

    return () => {
      isCancelled = true;
    };
  }, []);

  // ───────────────────────────────────────────────────────────────────────────
  // Cuando se selecciona o resuelve un modelo, cargamos sus talles para el filtro
  // ───────────────────────────────────────────────────────────────────────────
  useEffect(() => {
    let isCancelled = false;

    const modeloIdToLoad =
      formFilters.id_modelo ||
      (formFilters.modeloText &&
        zapatosList.find(
          (z) => z.nombre_modelo.toLowerCase() === formFilters.modeloText.trim().toLowerCase()
        )?.id_modelo);

    if (!modeloIdToLoad) {
      return;
    }

    async function loadTallesForFilter() {
      try {
        setLoadingFilterTalles(true);
        const res = await api.get(`/stock/modelo/${modeloIdToLoad}`);
        if (!isCancelled) {
          const talles = Array.isArray(res.data) ? res.data : res.data?.data || [];
          setFilterTalles(talles);
        }
      } catch (err) {
        if (!isCancelled) {
          console.error('Error al cargar talles del modelo filtrado:', err);
          setFilterTalles([]);
        }
      } finally {
        if (!isCancelled) setLoadingFilterTalles(false);
      }
    }

    loadTallesForFilter();

    return () => {
      isCancelled = true;
    };
  }, [formFilters.id_modelo, formFilters.modeloText, zapatosList]);

  // ───────────────────────────────────────────────────────────────────────────
  // Filtrado complementario en memoria para texto parcial, fechas y tipo
  // Esto garantiza que escribir letras incompletas (ej: "nik", "dep", "air")
  // devuelva en tiempo real exactamente los movimientos coincidentes.
  // ───────────────────────────────────────────────────────────────────────────
  const filteredMovimientos = useMemo(() => {
    return movimientosList.filter((item) => {
      // 1. Filtro por tipo (INGRESO / SALIDA)
      if (appliedFilters.tipo && item.tipo !== appliedFilters.tipo) {
        return false;
      }

      // 2. Filtro por fechaDesde
      if (appliedFilters.fechaDesde) {
        const itemTime = new Date(item.fecha_hora).getTime();
        const desdeTime = new Date(appliedFilters.fechaDesde).getTime();
        if (itemTime < desdeTime) return false;
      }

      // 3. Filtro por fechaHasta (se compara hasta el final del día)
      if (appliedFilters.fechaHasta) {
        const itemTime = new Date(item.fecha_hora).getTime();
        const hastaDate = new Date(appliedFilters.fechaHasta);
        hastaDate.setHours(23, 59, 59, 999);
        if (itemTime > hastaDate.getTime()) return false;
      }

      const modeloZapato = item.inventario_talles?.modelos_zapatos;

      // 4. Filtro por texto o coincidencia de Marca
      if (appliedFilters.marcaText && appliedFilters.marcaText.trim() !== '') {
        const term = appliedFilters.marcaText.trim().toLowerCase();
        const marcaNombre = modeloZapato?.marcas?.nombre_marca?.toLowerCase() || '';
        if (!marcaNombre.includes(term)) return false;
      }

      // 5. Filtro por texto o coincidencia de Categoría
      if (appliedFilters.categoriaText && appliedFilters.categoriaText.trim() !== '') {
        const term = appliedFilters.categoriaText.trim().toLowerCase();
        const catNombre = modeloZapato?.categorias?.nombre_categoria?.toLowerCase() || '';
        if (!catNombre.includes(term)) return false;
      }

      // 6. Filtro por texto o coincidencia de Modelo
      if (appliedFilters.modeloText && appliedFilters.modeloText.trim() !== '') {
        const term = appliedFilters.modeloText.trim().toLowerCase();
        const modNombre = modeloZapato?.nombre_modelo?.toLowerCase() || '';
        const modId = String(item.inventario_talles?.id_modelo || '');
        if (!modNombre.includes(term) && !modId.includes(term)) return false;
      }

      return true;
    });
  }, [movimientosList, appliedFilters]);

  // ───────────────────────────────────────────────────────────────────────────
  // Cálculo de Paginación (Soporta meta del servidor o paginación local)
  // ───────────────────────────────────────────────────────────────────────────
  const totalItems = filteredMovimientos.length;
  const effectiveTotalPages = serverLastPage || Math.max(1, Math.ceil(totalItems / pageSize));

  const paginatedItems = useMemo(() => {
    if (serverLastPage) {
      return filteredMovimientos;
    }
    const start = (currentPage - 1) * pageSize;
    return filteredMovimientos.slice(start, start + pageSize);
  }, [filteredMovimientos, currentPage, pageSize, serverLastPage]);

  const handlePageChange = (newPage) => {
    if (newPage < 1 || newPage > effectiveTotalPages) return;
    setCurrentPage(newPage);
    if (serverLastPage) {
      fetchMovimientos(appliedFilters, newPage, pageSize);
    }
  };

  const handlePageSizeChange = (e) => {
    const newLimit = Number(e.target.value) || 10;
    setPageSize(newLimit);
    setCurrentPage(1);
    fetchMovimientos(appliedFilters, 1, newLimit);
  };

  // ───────────────────────────────────────────────────────────────────────────
  // Manejadores de los Filtros de la Barra de Búsqueda
  // ───────────────────────────────────────────────────────────────────────────
  const handleConsultar = (e) => {
    if (e) e.preventDefault();
    setAppliedFilters({ ...formFilters });
    fetchMovimientos(formFilters, 1, pageSize);
  };

  const handleLimpiarFiltros = () => {
    const clean = {
      id_marca: '',
      marcaText: '',
      id_categoria: '',
      categoriaText: '',
      id_modelo: '',
      modeloText: '',
      id_inventario: '',
      fechaDesde: '',
      fechaHasta: '',
      tipo: '',
    };
    setFilterTalles([]);
    setFormFilters(clean);
    setAppliedFilters(clean);
    fetchMovimientos(clean, 1, pageSize);
  };

  // ───────────────────────────────────────────────────────────────────────────
  // Lógica del Modal: Registrar Movimiento
  // ───────────────────────────────────────────────────────────────────────────
  const handleOpenModal = () => {
    setModalForm({
      id_marca: '',
      marcaText: '',
      id_modelo: '',
      modeloText: '',
      id_inventario: '',
      tipo: 'INGRESO',
      cantidad: 1,
      observacion: '',
    });
    setModalTalles([]);
    setModalError('');
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    if (!modalSubmitting) {
      setIsModalOpen(false);
      setModalError('');
    }
  };

  // Manejador del paso 1 en el modal: Selección de Marca
  const handleModalSelectMarca = (opt) => {
    const marcaId = opt?.id || '';
    const marcaNombre = opt?.name || '';
    setModalForm((prev) => ({
      ...prev,
      id_marca: marcaId,
      marcaText: marcaNombre,
      // Al cambiar la marca, se limpia el modelo dependiente y sus talles
      id_modelo: '',
      modeloText: '',
      id_inventario: '',
    }));
    setModalTalles([]);
    setModalError('');
  };

  const handleModalMarcaTextChange = (val) => {
    setModalForm((prev) => ({
      ...prev,
      marcaText: val,
      ...(val === '' ? { id_marca: '', id_modelo: '', modeloText: '', id_inventario: '' } : {}),
    }));
    if (val === '') {
      setModalTalles([]);
    }
  };

  // Manejador del paso 2 en el modal: Selección de Modelo (Dependiente)
  const handleModalSelectModelo = async (opt) => {
    const modeloId = opt?.id || '';
    const modeloNombre = opt?.name || '';

    setModalForm((prev) => ({
      ...prev,
      id_modelo: modeloId,
      modeloText: modeloNombre,
      id_inventario: '',
    }));
    setModalError('');

    if (!modeloId) {
      setModalTalles([]);
      return;
    }

    try {
      setLoadingModalTalles(true);
      const res = await api.get(`/stock/modelo/${modeloId}`);
      const talles = Array.isArray(res.data) ? res.data : res.data?.data || [];
      setModalTalles(talles);

      if (talles.length > 0) {
        setModalForm((prev) => ({
          ...prev,
          id_modelo: modeloId,
          modeloText: modeloNombre,
          id_inventario: String(talles[0].id_inventario),
        }));
      }
    } catch (err) {
      console.error('Error al cargar talles para el modal:', err);
      setModalError('No se pudieron cargar los talles del modelo seleccionado.');
      setModalTalles([]);
    } finally {
      setLoadingModalTalles(false);
    }
  };

  // Talle seleccionado actualmente en el modal para calcular el stock disponible
  const selectedModalTalle = useMemo(() => {
    if (!modalForm.id_inventario) return null;
    return modalTalles.find((t) => String(t.id_inventario) === String(modalForm.id_inventario)) || null;
  }, [modalTalles, modalForm.id_inventario]);

  // Validación de stock al hacer salida
  const isSalidaExcedida = useMemo(() => {
    if (modalForm.tipo !== 'SALIDA' || !selectedModalTalle) return false;
    return Number(modalForm.cantidad) > Number(selectedModalTalle.stock_actual);
  }, [modalForm.tipo, modalForm.cantidad, selectedModalTalle]);

  // Envío del formulario del Modal: POST /movimientos
  const handleSubmitMovimiento = async (e) => {
    e.preventDefault();
    setModalError('');

    if (!modalForm.id_marca && !modalForm.marcaText) {
      setModalError('Debés seleccionar una marca primero.');
      return;
    }
    if (!modalForm.id_modelo) {
      setModalError('Debés seleccionar un modelo de zapato.');
      return;
    }
    if (!modalForm.id_inventario) {
      setModalError('Debés seleccionar un talle específico.');
      return;
    }
    const cantNum = Number(modalForm.cantidad);
    if (isNaN(cantNum) || cantNum < 1) {
      setModalError('La cantidad debe ser un número entero mayor o igual a 1.');
      return;
    }

    if (modalForm.tipo === 'SALIDA' && selectedModalTalle && cantNum > selectedModalTalle.stock_actual) {
      setModalError(
        `Stock insuficiente para salida. Stock actual: ${selectedModalTalle.stock_actual}, solicitado: ${cantNum}`
      );
      return;
    }

    try {
      setModalSubmitting(true);
      const payload = {
        id_inventario: Number(modalForm.id_inventario),
        tipo: modalForm.tipo,
        cantidad: cantNum,
        observacion: modalForm.observacion.trim() || undefined,
      };

      await api.post('/movimientos', payload);

      showToast(
        `Movimiento de ${modalForm.tipo === 'INGRESO' ? 'ingreso (+)' : 'salida (-)'} registrado con éxito.`,
        'success'
      );
      handleCloseModal();
      fetchMovimientos(appliedFilters, 1, pageSize);
    } catch (err) {
      console.error('Error al registrar movimiento:', err);
      const msg =
        err.response?.data?.message ||
        'No se pudo registrar el movimiento. Verifique los datos ingresados.';
      setModalError(Array.isArray(msg) ? msg.join(', ') : msg);
    } finally {
      setModalSubmitting(false);
    }
  };

  return (
    <div className="p-8 bg-gray-50 min-h-screen">
      {/* Toast Flotante de Notificaciones */}
      {toast && (
        <div
          className={`fixed top-6 right-6 z-50 px-4 py-3 rounded-lg shadow-xl text-white text-sm font-medium flex items-center gap-3 transition-all ${
            toast.type === 'error' ? 'bg-red-600' : 'bg-emerald-600'
          }`}
        >
          {toast.type === 'error' ? (
            <svg className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          ) : (
            <svg className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
            </svg>
          )}
          <span>{toast.message}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="ml-2 hover:opacity-75 font-bold cursor-pointer text-base leading-none"
            aria-label="Cerrar notificación"
          >
            &times;
          </button>
        </div>
      )}

      {/* Cabecera Principal */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold text-gray-800">Historial de Movimientos</h1>
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-gray-200 text-gray-700">
              Libro Contable Inmutable
            </span>
          </div>
          <p className="text-xs text-gray-500 mt-1">
            Auditoría histórica de todos los ingresos y egresos de mercadería. Los registros son permanentes.
          </p>
        </div>

        {/* Botón Principal: Registrar Movimiento */}
        <button
          type="button"
          onClick={handleOpenModal}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-medium text-sm shadow-xs hover:shadow transition cursor-pointer shrink-0"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v16m8-8H4" />
          </svg>
          <span>Registrar Movimiento</span>
        </button>
      </div>

      {/* ───────────────────────────────────────────────────────────────────── */}
      {/* 1. Barra de Búsqueda Avanzada */}
      {/* ───────────────────────────────────────────────────────────────────── */}
      <div className="mb-6 bg-white p-5 rounded-xl border border-gray-200 shadow-xs">
        <div className="flex items-center justify-between pb-3 mb-4 border-b border-gray-100">
          <div className="flex items-center gap-2 text-sm font-semibold text-gray-700">
            <svg className="w-4 h-4 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" />
            </svg>
            <span>Buscador</span>
          </div>
          <span className="text-xs text-gray-400">
            Escribí para achicar opciones o consultá texto parcial
          </span>
        </div>

        <form onSubmit={handleConsultar} className="space-y-4">
          {/* Fila 1: Filtros en Embudo (Marca obligatoria previa -> Modelo dependiente -> Talle) y Categoría */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            {/* 1. Filtro Previo Obligatorio: Marca (Paso inicial del Embudo) */}
            <SearchableFilterInput
              label="1. Marca (Paso inicial)"
              endpoint="/marcas"
              idField="id_marca"
              nameField="nombre_marca"
              idValue={formFilters.id_marca}
              textValue={formFilters.marcaText}
              onSelect={({ id, name }) => {
                setFormFilters((prev) => ({
                  ...prev,
                  id_marca: id,
                  marcaText: name,
                  // Al seleccionar o cambiar de marca, se limpia el modelo dependiente y sus talles
                  id_modelo: '',
                  modeloText: '',
                  id_inventario: '',
                }));
                setFilterTalles([]);
              }}
              onTextChange={(val) => {
                setFormFilters((prev) => ({
                  ...prev,
                  marcaText: val,
                  ...(val === '' ? { id_marca: '', id_modelo: '', modeloText: '', id_inventario: '' } : {}),
                }));
                if (!val) setFilterTalles([]);
              }}
              placeholder="Ej: Nike, Puma..."
              emptyMessage="No se encontraron marcas para"
              optionalLabel="-- Todas las marcas --"
            />

            {/* 2. Buscador de Modelo Dependiente (Filtro en Embudo acotado a la Marca) */}
            <SearchableFilterInput
              label="2. Modelo de Zapato (Dependiente)"
              endpoint="/zapatos"
              queryParams={formFilters.marcaText ? { marca: formFilters.marcaText } : undefined}
              idField="id_modelo"
              nameField="nombre_modelo"
              idValue={formFilters.id_modelo}
              textValue={formFilters.modeloText}
              disabled={!formFilters.marcaText && !formFilters.id_marca}
              disabledPlaceholder="Seleccioná primero una marca..."
              onSelect={({ id, name }) => {
                setFormFilters((prev) => ({
                  ...prev,
                  id_modelo: id,
                  modeloText: name,
                  id_inventario: '', // Reiniciar talle si cambia el modelo
                }));
                if (!id) setFilterTalles([]);
              }}
              onTextChange={(val) => {
                setFormFilters((prev) => ({
                  ...prev,
                  modeloText: val,
                  ...(val === '' ? { id_modelo: '', id_inventario: '' } : {}),
                }));
                if (!val) setFilterTalles([]);
              }}
              placeholder={
                formFilters.marcaText
                  ? `Buscar modelo de ${formFilters.marcaText}...`
                  : 'Seleccioná primero una marca...'
              }
              emptyMessage="No se encontraron modelos para"
              optionalLabel="-- Todos los modelos de la marca --"
            />

            {/* 3. Selector: Talle específico del modelo */}
            <div>
              <label htmlFor="filter-inventario" className="block text-xs font-semibold text-gray-700 mb-1">
                3. Talle específico
              </label>
              <select
                id="filter-inventario"
                name="id_inventario"
                value={formFilters.id_inventario}
                onChange={(e) =>
                  setFormFilters((prev) => ({ ...prev, id_inventario: e.target.value }))
                }
                disabled={(!formFilters.id_modelo && !formFilters.modeloText) || loadingFilterTalles}
                className={`w-full px-3 py-2 border rounded-lg text-sm text-gray-800 bg-white focus:outline-none focus:ring-2 focus:ring-blue-200 focus:border-blue-600 transition ${
                  !formFilters.id_modelo && !formFilters.modeloText
                    ? 'border-gray-200 bg-gray-50 text-gray-400 cursor-not-allowed'
                    : 'border-gray-300'
                }`}
              >
                <option value="">
                  {!formFilters.id_modelo && !formFilters.modeloText
                    ? 'Elegí un modelo primero'
                    : loadingFilterTalles
                    ? 'Cargando talles...'
                    : 'Todos los talles'}
                </option>
                {filterTalles.map((t) => (
                  <option key={t.id_inventario} value={t.id_inventario}>
                    Talle {formatTalle(t.talle)} (Stock actual: {t.stock_actual})
                  </option>
                ))}
              </select>
            </div>

            {/* 4. Buscador Desplegable: Categoría (Opcional) */}
            <SearchableFilterInput
              label="Categoría (Opcional)"
              endpoint="/categorias"
              idField="id_categoria"
              nameField="nombre_categoria"
              idValue={formFilters.id_categoria}
              textValue={formFilters.categoriaText}
              onSelect={({ id, name }) => {
                setFormFilters((prev) => ({
                  ...prev,
                  id_categoria: id,
                  categoriaText: name,
                }));
              }}
              onTextChange={(val) => {
                setFormFilters((prev) => ({
                  ...prev,
                  categoriaText: val,
                  ...(val === '' ? { id_categoria: '' } : {}),
                }));
              }}
              placeholder="Ej: Running, Casual..."
              emptyMessage="No se encontraron categorías para"
              optionalLabel="-- Todas las categorías --"
            />
          </div>

          {/* Fila 2: Filtros por Fechas, Tipo de Movimiento y Botones */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end pt-2 border-t border-gray-100">
            {/* Fecha Desde */}
            <div className="md:col-span-3">
              <label htmlFor="filter-fecha-desde" className="block text-xs font-semibold text-gray-700 mb-1">
                Fecha Desde
              </label>
              <input
                id="filter-fecha-desde"
                type="date"
                name="fechaDesde"
                value={formFilters.fechaDesde}
                onChange={(e) =>
                  setFormFilters((prev) => ({ ...prev, fechaDesde: e.target.value }))
                }
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm text-gray-800 bg-white focus:outline-none focus:ring-2 focus:ring-blue-200 focus:border-blue-600 transition"
              />
            </div>

            {/* Fecha Hasta */}
            <div className="md:col-span-3">
              <label htmlFor="filter-fecha-hasta" className="block text-xs font-semibold text-gray-700 mb-1">
                Fecha Hasta
              </label>
              <input
                id="filter-fecha-hasta"
                type="date"
                name="fechaHasta"
                value={formFilters.fechaHasta}
                onChange={(e) =>
                  setFormFilters((prev) => ({ ...prev, fechaHasta: e.target.value }))
                }
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm text-gray-800 bg-white focus:outline-none focus:ring-2 focus:ring-blue-200 focus:border-blue-600 transition"
              />
            </div>

            {/* Tipo de Movimiento */}
            <div className="md:col-span-3">
              <label htmlFor="filter-tipo" className="block text-xs font-semibold text-gray-700 mb-1">
                Tipo de Movimiento
              </label>
              <select
                id="filter-tipo"
                name="tipo"
                value={formFilters.tipo}
                onChange={(e) =>
                  setFormFilters((prev) => ({ ...prev, tipo: e.target.value }))
                }
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm text-gray-800 bg-white focus:outline-none focus:ring-2 focus:ring-blue-200 focus:border-blue-600 transition"
              >
                <option value="">Todos (Ingreso y Salida)</option>
                <option value="INGRESO">Solo Ingresos (+)</option>
                <option value="SALIDA">Solo Salidas / Egresos (-)</option>
              </select>
            </div>

            {/* Botones: Consultar y Limpiar */}
            <div className="md:col-span-3 flex items-center gap-2">
              <button
                type="submit"
                disabled={loading}
                className="flex-1 inline-flex items-center justify-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white font-medium py-2 px-4 rounded-lg shadow-xs hover:shadow transition cursor-pointer text-sm disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
                <span>Consultar</span>
              </button>

              <button
                type="button"
                onClick={handleLimpiarFiltros}
                disabled={loading}
                className="inline-flex items-center justify-center gap-1.5 bg-white hover:bg-gray-100 text-gray-700 font-medium py-2 px-3 rounded-lg border border-gray-300 shadow-xs hover:shadow transition cursor-pointer text-sm disabled:opacity-50 disabled:cursor-not-allowed"
                title="Restablecer filtros"
              >
                <svg className="w-4 h-4 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                </svg>
                <span>Limpiar</span>
              </button>
            </div>
          </div>
        </form>
      </div>

      {/* Mensaje de Error en la Carga */}
      {fetchError && (
        <div className="mb-6 p-4 bg-red-50 border-l-4 border-red-500 text-red-700 text-sm rounded-lg flex items-center justify-between">
          <span>{fetchError}</span>
          <button
            type="button"
            onClick={() => fetchMovimientos(appliedFilters, currentPage, pageSize)}
            className="text-sm font-semibold underline hover:text-red-900 cursor-pointer ml-4"
          >
            Reintentar
          </button>
        </div>
      )}

      {/* ───────────────────────────────────────────────────────────────────── */}
      {/* 2. Tabla del Historial (Lectura e Inmutable) */}
      {/* ───────────────────────────────────────────────────────────────────── */}
      <div className="bg-white rounded-xl shadow-md border border-gray-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-gray-800">
              <tr>
                <th className="px-6 py-3.5 text-left text-xs font-semibold text-gray-100 uppercase tracking-wider">
                  ID Movimiento
                </th>
                <th className="px-6 py-3.5 text-left text-xs font-semibold text-gray-100 uppercase tracking-wider">
                  Modelo / Marca
                </th>
                <th className="px-6 py-3.5 text-left text-xs font-semibold text-gray-100 uppercase tracking-wider">
                  Talle
                </th>
                <th className="px-6 py-3.5 text-left text-xs font-semibold text-gray-100 uppercase tracking-wider">
                  Tipo
                </th>
                <th className="px-6 py-3.5 text-left text-xs font-semibold text-gray-100 uppercase tracking-wider">
                  Cantidad
                </th>
                <th className="px-6 py-3.5 text-left text-xs font-semibold text-gray-100 uppercase tracking-wider">
                  Fecha/Hora
                </th>
                <th className="px-6 py-3.5 text-left text-xs font-semibold text-gray-100 uppercase tracking-wider">
                  Observación
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {loading ? (
                <tr>
                  <td colSpan="7" className="px-6 py-12 text-center text-gray-500 text-sm">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <svg className="w-8 h-8 animate-spin text-blue-600" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z"></path>
                      </svg>
                      <span>Cargando movimientos de stock...</span>
                    </div>
                  </td>
                </tr>
              ) : paginatedItems.length === 0 ? (
                <tr>
                  <td colSpan="7" className="px-6 py-12 text-center text-gray-500 text-sm">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <svg className="w-10 h-10 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                      </svg>
                      {/* Texto Exacto Requerido */}
                      <span className="font-medium text-gray-600">
                        No hay movimientos registrados con estos filtros.
                      </span>
                      <span className="text-xs text-gray-400">
                        Ajustá los filtros de marca, categoría, modelo, fechas o tipo para ver más resultados.
                      </span>
                    </div>
                  </td>
                </tr>
              ) : (
                paginatedItems.map((item) => {
                  const modeloZapato = item.inventario_talles?.modelos_zapatos;
                  const nombreModelo = modeloZapato?.nombre_modelo || `Modelo #${item.inventario_talles?.id_modelo || '—'}`;
                  const nombreMarca = modeloZapato?.marcas?.nombre_marca;
                  const nombreCategoria = modeloZapato?.categorias?.nombre_categoria;
                  const talleValor = item.inventario_talles?.talle;
                  const esIngreso = item.tipo === 'INGRESO';

                  return (
                    <tr key={item.id_movimiento} className="hover:bg-gray-50 transition-colors">
                      {/* ID Movimiento */}
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                        <span className="font-mono text-xs font-semibold px-2 py-1 bg-gray-100 text-gray-700 rounded border border-gray-200">
                          #{item.id_movimiento}
                        </span>
                      </td>

                      {/* Modelo / Marca */}
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900 font-medium">
                        <div className="flex flex-col">
                          <span className="font-semibold text-gray-800">{nombreModelo}</span>
                          <div className="flex items-center gap-1.5 text-xs text-gray-400">
                            {nombreMarca && <span>Marca: {nombreMarca}</span>}
                            {nombreMarca && nombreCategoria && <span>•</span>}
                            {nombreCategoria && <span>{nombreCategoria}</span>}
                          </div>
                        </div>
                      </td>

                      {/* Talle */}
                      <td className="px-6 py-4 whitespace-nowrap text-sm">
                        <span className="inline-flex items-center px-2.5 py-1 rounded-md text-xs font-bold bg-blue-50 text-blue-700 border border-blue-200">
                          Talle {formatTalle(talleValor)}
                        </span>
                      </td>

                      {/* Tipo (INGRESO / SALIDA) */}
                      <td className="px-6 py-4 whitespace-nowrap text-sm">
                        {esIngreso ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 border border-emerald-200">
                            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M7 11l5-5m0 0l5 5m-5-5v12" />
                            </svg>
                            INGRESO
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-rose-100 text-rose-800 border border-rose-200">
                            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M17 13l-5 5m0 0l-5-5m5 5V6" />
                            </svg>
                            SALIDA
                          </span>
                        )}
                      </td>

                      {/* Cantidad (+5 verde, -2 rojo) */}
                      <td className="px-6 py-4 whitespace-nowrap text-sm">
                        {esIngreso ? (
                          <span className="text-emerald-600 font-bold text-base font-mono">
                            +{item.cantidad}
                          </span>
                        ) : (
                          <span className="text-red-600 font-bold text-base font-mono">
                            -{item.cantidad}
                          </span>
                        )}
                      </td>

                      {/* Fecha / Hora */}
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                        <span className="font-mono text-xs text-gray-700">
                          {formatFechaHora(item.fecha_hora)}
                        </span>
                      </td>

                      {/* Observación */}
                      <td className="px-6 py-4 text-sm text-gray-600 max-w-[150px] truncate" title={item.observacion || ''}>
                        {item.observacion ? (
                          <span className="text-gray-800 block truncate" title={item.observacion}>
                            {item.observacion}
                          </span>
                        ) : (
                          <span className="text-gray-400 italic text-xs">Sin observación</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* ─────────────────────────────────────────────────────────────────── */}
        {/* 3. Paginación */}
        {/* ─────────────────────────────────────────────────────────────────── */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 px-6 py-4 border-t border-gray-200 bg-gray-50/50">
          <div className="flex items-center gap-2 text-xs text-gray-500">
            <span>Mostrar</span>
            <select
              value={pageSize}
              onChange={handlePageSizeChange}
              className="border border-gray-300 rounded px-2 py-1 bg-white text-xs text-gray-700 focus:outline-none focus:ring-1 focus:ring-blue-500"
            >
              <option value="10">10</option>
              <option value="20">20</option>
              <option value="50">50</option>
            </select>
            <span>por página</span>
            <span className="text-gray-400">|</span>
            <span>
              Total: <strong className="text-gray-700">{totalItems}</strong> registros
            </span>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => handlePageChange(currentPage - 1)}
              disabled={currentPage <= 1 || loading}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition cursor-pointer shadow-xs"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 19l-7-7 7-7" />
              </svg>
              <span>Anterior</span>
            </button>

            <span className="text-sm font-medium text-gray-600">
              Página <span className="font-semibold text-gray-800">{currentPage}</span> de{' '}
              <span className="font-semibold text-gray-800">{effectiveTotalPages}</span>
            </span>

            <button
              type="button"
              onClick={() => handlePageChange(currentPage + 1)}
              disabled={currentPage >= effectiveTotalPages || loading}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition cursor-pointer shadow-xs"
            >
              <span>Siguiente</span>
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5l7 7-7 7" />
              </svg>
            </button>
          </div>
        </div>
      </div>

      {/* ───────────────────────────────────────────────────────────────────── */}
      {/* 5. Modal: Registrar Nuevo Movimiento de Stock */}
      {/* ───────────────────────────────────────────────────────────────────── */}
      {isModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
          onClick={handleCloseModal}
        >
          <div
            className="bg-white rounded-xl shadow-2xl w-full max-w-lg overflow-hidden transform transition-all border border-gray-100"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Cabecera del Modal */}
            <div className="px-6 py-4 bg-gray-900 text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="p-1.5 bg-blue-600 rounded-lg">
                  <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4" />
                  </svg>
                </div>
                <div>
                  <h3 className="text-base font-bold">Registrar Movimiento de Stock</h3>
                  <p className="text-xs text-gray-400">Operación contable e inmutable de inventario</p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleCloseModal}
                disabled={modalSubmitting}
                className="text-gray-400 hover:text-white transition cursor-pointer text-xl leading-none"
              >
                &times;
              </button>
            </div>

            {/* Formulario del Modal */}
            <form onSubmit={handleSubmitMovimiento} className="p-6 space-y-4">
              {modalError && (
                <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-lg flex items-start gap-2">
                  <svg className="w-4 h-4 text-red-500 shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <span>{modalError}</span>
                </div>
              )}

              {/* Campo 1: Marca obligatoria previa (Paso inicial del Embudo) */}
              <SearchableFilterInput
                label="1. Marca * (Paso inicial)"
                required
                endpoint="/marcas"
                idField="id_marca"
                nameField="nombre_marca"
                idValue={modalForm.id_marca}
                textValue={modalForm.marcaText}
                onSelect={(opt) => handleModalSelectMarca(opt)}
                onTextChange={handleModalMarcaTextChange}
                placeholder="Escribí para buscar marca..."
                emptyMessage="No se encontraron marcas para"
                optionalLabel="-- Quitar selección de marca --"
                disabled={modalSubmitting}
              />

              {/* Campo 2: Modelo de zapato dependiente de la marca seleccionada */}
              <SearchableFilterInput
                label="2. Modelo de Zapato * (Dependiente)"
                required
                endpoint="/zapatos"
                queryParams={modalForm.marcaText ? { marca: modalForm.marcaText } : undefined}
                idField="id_modelo"
                nameField="nombre_modelo"
                idValue={modalForm.id_modelo}
                textValue={modalForm.modeloText}
                disabled={(!modalForm.marcaText && !modalForm.id_marca) || modalSubmitting}
                disabledPlaceholder="Seleccioná primero una marca..."
                onSelect={(opt) => handleModalSelectModelo(opt)}
                onTextChange={(val) => {
                  setModalForm((prev) => ({
                    ...prev,
                    modeloText: val,
                    ...(val === '' ? { id_modelo: '', id_inventario: '' } : {}),
                  }));
                  if (!val) setModalTalles([]);
                }}
                placeholder={
                  modalForm.marcaText
                    ? `Buscar modelo de ${modalForm.marcaText}...`
                    : 'Seleccioná primero una marca...'
                }
                emptyMessage="No se encontraron modelos para"
                optionalLabel="-- Seleccionar otro modelo --"
              />

              {/* Campo 3: Talle */}
              <div>
                <label htmlFor="modal-talle" className="block text-xs font-semibold text-gray-700 mb-1">
                  3. Talle Disponible <span className="text-red-500">*</span>
                </label>
                <select
                  id="modal-talle"
                  value={modalForm.id_inventario}
                  onChange={(e) =>
                    setModalForm((prev) => ({ ...prev, id_inventario: e.target.value }))
                  }
                  required
                  disabled={!modalForm.id_modelo || loadingModalTalles || modalSubmitting}
                  className={`w-full px-3 py-2 border rounded-lg text-sm text-gray-800 bg-white focus:outline-none focus:ring-2 focus:ring-blue-200 focus:border-blue-600 transition ${
                    !modalForm.id_modelo
                      ? 'border-gray-200 bg-gray-50 text-gray-400 cursor-not-allowed'
                      : 'border-gray-300'
                  }`}
                >
                  {!modalForm.id_modelo ? (
                    <option value="">Seleccioná primero un modelo de la lista</option>
                  ) : loadingModalTalles ? (
                    <option value="">Cargando talles disponibles...</option>
                  ) : modalTalles.length === 0 ? (
                    <option value="">No hay talles registrados para este modelo</option>
                  ) : (
                    modalTalles.map((t) => (
                      <option key={t.id_inventario} value={t.id_inventario}>
                        Talle {formatTalle(t.talle)} — Stock actual: {t.stock_actual} un.
                      </option>
                    ))
                  )}
                </select>

                {modalForm.id_modelo && !loadingModalTalles && modalTalles.length === 0 && (
                  <p className="text-xs text-amber-600 mt-1">
                    Este modelo no tiene talles creados en inventario. Podés agregarlos en la pantalla de <strong>Stock</strong>.
                  </p>
                )}
              </div>

              {/* Campo 4: Tipo de Movimiento */}
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                  4. Tipo de Operación <span className="text-red-500">*</span>
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setModalForm((prev) => ({ ...prev, tipo: 'INGRESO' }))}
                    className={`py-2 px-3 rounded-lg border text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer transition ${
                      modalForm.tipo === 'INGRESO'
                        ? 'bg-emerald-50 border-emerald-500 text-emerald-700 shadow-xs ring-2 ring-emerald-200'
                        : 'border-gray-200 text-gray-600 hover:bg-gray-50'
                    }`}
                  >
                    <svg className="w-4 h-4 text-emerald-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v16m8-8H4" />
                    </svg>
                    <span>Ingreso (+)</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setModalForm((prev) => ({ ...prev, tipo: 'SALIDA' }))}
                    className={`py-2 px-3 rounded-lg border text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer transition ${
                      modalForm.tipo === 'SALIDA'
                        ? 'bg-rose-50 border-rose-500 text-rose-700 shadow-xs ring-2 ring-rose-200'
                        : 'border-gray-200 text-gray-600 hover:bg-gray-50'
                    }`}
                  >
                    <svg className="w-4 h-4 text-rose-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M20 12H4" />
                    </svg>
                    <span>Salida / Egreso (-)</span>
                  </button>
                </div>
              </div>

              {/* Campo 5: Cantidad */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label htmlFor="modal-cantidad" className="block text-xs font-semibold text-gray-700">
                    5. Cantidad de Unidades <span className="text-red-500">*</span>
                  </label>
                  {selectedModalTalle && (
                    <span className="text-xs text-gray-500">
                      Stock actual: <strong className="text-gray-800">{selectedModalTalle.stock_actual}</strong> un.
                    </span>
                  )}
                </div>
                <input
                  id="modal-cantidad"
                  type="number"
                  min="1"
                  step="1"
                  required
                  disabled={modalSubmitting}
                  value={modalForm.cantidad}
                  onChange={(e) =>
                    setModalForm((prev) => ({ ...prev, cantidad: e.target.value }))
                  }
                  className={`w-full px-3 py-2 border rounded-lg text-sm text-gray-800 bg-white focus:outline-none focus:ring-2 transition ${
                    isSalidaExcedida
                      ? 'border-red-500 focus:ring-red-200'
                      : 'border-gray-300 focus:ring-blue-200 focus:border-blue-600'
                  }`}
                  placeholder="Ej: 5"
                />
                {isSalidaExcedida && (
                  <p className="text-xs text-red-600 mt-1 font-medium">
                    La cantidad supera el stock disponible ({selectedModalTalle?.stock_actual} unidades).
                  </p>
                )}
              </div>

              {/* Campo 6: Observación */}
              <div>
                <label htmlFor="modal-observacion" className="block text-xs font-semibold text-gray-700 mb-1">
                  6. Observación <span className="text-gray-400 font-normal">(Opcional, máx. 50 car.)</span>
                </label>
                <textarea
                  id="modal-observacion"
                  rows="2"
                  maxLength="50"
                  disabled={modalSubmitting}
                  value={modalForm.observacion}
                  onChange={(e) =>
                    setModalForm((prev) => ({ ...prev, observacion: e.target.value }))
                  }
                  placeholder="Ej: Reposición de mercadería por proveedor / Venta directa en mostrador"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm text-gray-800 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-200 focus:border-blue-600 transition resize-none"
                />
              </div>

              {/* Botones de Acción */}
              <div className="flex items-center justify-end gap-3 pt-3 border-t border-gray-100">
                <button
                  type="button"
                  onClick={handleCloseModal}
                  disabled={modalSubmitting}
                  className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg text-sm font-medium hover:bg-gray-50 transition cursor-pointer disabled:opacity-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={
                    modalSubmitting ||
                    !modalForm.id_marca ||
                    !modalForm.id_modelo ||
                    !modalForm.id_inventario ||
                    modalTalles.length === 0 ||
                    isSalidaExcedida ||
                    Number(modalForm.cantidad) < 1
                  }
                  className="inline-flex items-center gap-2 px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium shadow-xs hover:shadow transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {modalSubmitting ? (
                    <>
                      <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z"></path>
                      </svg>
                      <span>Registrando...</span>
                    </>
                  ) : (
                    <span>Confirmar Registro</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}