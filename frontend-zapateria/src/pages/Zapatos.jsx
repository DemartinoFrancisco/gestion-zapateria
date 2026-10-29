import { useState, useEffect, useCallback, useRef } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import api from '../api/axiosConfig';
import Pagination from '../components/Pagination';
import TotalIndicator from '../components/TotalIndicator';

// ─────────────────────────────────────────────────────────────────────────────
// Componente: SearchableAutocompleteInput
// Input de texto con autocompletado en tiempo real,
// limita las sugerencias desplegables a un máximo de 3 resultados
// ─────────────────────────────────────────────────────────────────────────────
function SearchableAutocompleteInput({
  label,
  required = false,
  endpoint, // Endpoint a consultar en el backend (ej: '/marcas' o '/categorias')
  idField = 'id', // Campo de ID en el objeto recibido (ej: 'id_marca' o 'id_categoria')
  nameField = 'name', // Campo de nombre visible en el objeto (ej: 'nombre_marca' o 'nombre_categoria')
  idValue = '',
  textValue = '',
  value,
  onChange,
  onSelect,
  onTextChange,
  placeholder = 'Buscar...',
  emptyMessage = 'No se encontraron resultados para',
  error = null,
  disabled = false,
  optionalLabel = null,
  initialOptions = [],
  maxSuggestions = 3,
  size = 'md', // 'sm' para barra de filtros, 'md' para modales
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [suggestions, setSuggestions] = useState([]);
  const [loadingSuggestions, setLoadingSuggestions] = useState(false);
  const containerRef = useRef(null);
  const debounceTimerRef = useRef(null);
  const abortControllerRef = useRef(null);

  // Valor de ID actual (soporta tanto idValue como value)
  const currentId = value !== undefined && value !== '' ? value : idValue;

  // Consulta al backend y filtra hasta un máximo de 3 sugerencias
  const fetchSuggestions = useCallback(
    async (queryText) => {
      if (!endpoint) return;

      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
      abortControllerRef.current = new AbortController();

      setLoadingSuggestions(true);
      try {
        const res = await api.get(endpoint, {
          params: { limit: 100 },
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
    [endpoint, idField, nameField, maxSuggestions]
  );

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

  // Limpiar temporizadores y peticiones pendientes al desmontar
  useEffect(() => {
    return () => {
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
      if (abortControllerRef.current) abortControllerRef.current.abort();
    };
  }, []);

  // Sincronizar nombre si llega un ID numérico pero el texto visible está vacío (ej: carga inicial o edición)
  useEffect(() => {
    if (currentId && !textValue && initialOptions.length > 0) {
      const match = initialOptions.find((opt) => String(opt.id) === String(currentId));
      if (match && onTextChange) {
        onTextChange(match.name);
      }
    }
  }, [currentId, textValue, initialOptions, onTextChange]);

  const handleInputChange = (e) => {
    const val = e.target.value;
    if (onTextChange) onTextChange(val);
    setIsOpen(true);

    // Si el usuario modifica el texto, invalidamos el ID anterior para evitar envíos inconsistentes
    if (currentId) {
      if (onSelect) onSelect({ id: '', name: val });
      if (onChange) onChange('');
    }

    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }

    // Consulta al backend en tiempo real
    debounceTimerRef.current = setTimeout(() => {
      fetchSuggestions(val);
    }, 150);
  };

  const handleFocus = () => {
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
      if (onSelect) onSelect({ id: numId, name: opt.name });
      if (onChange) onChange(numId);
      if (onTextChange) onTextChange(opt.name);
    } else {
      if (onSelect) onSelect({ id: '', name: '' });
      if (onChange) onChange('');
      if (onTextChange) onTextChange('');
    }
    setIsOpen(false);
  };

  const handleClear = (e) => {
    e.stopPropagation();
    if (onSelect) onSelect({ id: '', name: '' });
    if (onChange) onChange('');
    if (onTextChange) onTextChange('');
    setIsOpen(false);
  };

  const isSmall = size === 'sm';

  return (
    <div className="relative" ref={containerRef}>
      {label && (
        <label
          className={`block font-semibold text-gray-700 mb-1 ${
            isSmall ? 'text-xs text-gray-600' : 'text-sm'
          }`}
        >
          {label} {required && <span className="text-red-500">*</span>}
        </label>
      )}

      <div className="relative">
        <input
          type="text"
          autoComplete="off"
          disabled={disabled}
          value={textValue}
          placeholder={placeholder}
          onFocus={handleFocus}
          onChange={handleInputChange}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              setIsOpen(false);
            }
          }}
          className={`w-full ${
            isSmall
              ? 'px-3 py-1.5 pr-14 text-xs bg-gray-50'
              : 'pl-3.5 pr-16 py-2.5 text-sm bg-white'
          } border rounded-lg text-gray-800 placeholder-gray-400 focus:outline-none focus:ring-2 transition ${
            error
              ? 'border-red-500 focus:ring-red-200'
              : 'border-gray-300 focus:ring-blue-200 focus:border-blue-600'
          } ${disabled ? 'opacity-60 cursor-not-allowed bg-gray-50' : 'cursor-text focus:bg-white'}`}
        />

        {/* Botones de acción: Limpiar y Flecha Desplegable */}
        <div
          className={`absolute inset-y-0 right-0 ${
            isSmall ? 'pr-2' : 'pr-2.5'
          } flex items-center gap-1`}
        >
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
            className="text-gray-400 hover:text-gray-600 p-1 cursor-pointer transition"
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

      {/* Menú Desplegable con un MÁXIMO de 3 sugerencias consultadas al backend */}
      {isOpen && !disabled && (
        <div className="absolute z-50 mt-1 w-full bg-white rounded-lg shadow-xl border border-gray-200 max-h-56 overflow-y-auto py-1">
          {/* Opción de deselección / Todos cuando es opcional */}
          {optionalLabel && (currentId || textValue) && (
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
                (currentId && String(opt.id) === String(currentId)) ||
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
                  <span className="truncate font-medium">{opt.name}</span>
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

export default function Zapatos() {
  // Estado principal de Zapatos
  const [zapatos, setZapatos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState(null);

  // Listas auxiliares para selects (Marcas y Categorías)
  const [marcasList, setMarcasList] = useState([]);
  const [categoriasList, setCategoriasList] = useState([]);
  const [loadingAux, setLoadingAux] = useState(false);

  // Filtros de búsqueda avanzada (Query Parameters para GET /zapatos)
  const [filters, setFilters] = useState({
    marca: '',
    categoria: '',
    activo: 'todos', // 'todos' = Todos (default / omitido), 'true' = Activos, 'false' = Inactivos
    precioMin: '',
    precioMax: '',
    page: 1,
    limit: 10,
  });

  // Estado temporal de los inputs de la barra de filtros
  const [filterInputs, setFilterInputs] = useState({
    marca: '',
    categoria: '',
    activo: 'todos',
    precioMin: '',
    precioMax: '',
  });

  // Totales de modelos: coincidencias con filtros y total global en la base de datos
  const [totalItems, setTotalItems] = useState(0);
  const [totalGlobal, setTotalGlobal] = useState(null);
  const [totalPages, setTotalPages] = useState(1);

  // Modal para Crear / Editar Zapato (react-hook-form)
  const [modalMode, setModalMode] = useState(null);
  const [selectedZapato, setSelectedZapato] = useState(null);
  const [serverError, setServerError] = useState('');

  // Modal de Confirmación de Alto Impacto (Inactivar / Reactivar)
  const [confirmModal, setConfirmModal] = useState(null);
  const [isActionLoading, setIsActionLoading] = useState(false);

  // Modal para Ajuste Masivo de Precios (PATCH /zapatos/ajustar-precios)
  const [isAjustarModalOpen, setIsAjustarModalOpen] = useState(false);
  const [ajustarServerError, setAjustarServerError] = useState('');

  const [toast, setToast] = useState(null);

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => {
      setToast(null);
    }, 4500);
  };

  // react-hook-form para el modal de Crear/Editar
  const {
    register,
    handleSubmit,
    reset,
    setValue,
    control,
    formState: { errors, isSubmitting },
  } = useForm({
    defaultValues: {
      nombre_modelo: '',
      id_marca: '',
      id_categoria: '',
      precio_lista: '',
    },
  });

  // react-hook-form para el modal de Ajuste Masivo de Precios
  const {
    register: registerAjuste,
    handleSubmit: handleSubmitAjuste,
    reset: resetAjuste,
    setValue: setValueAjuste,
    control: controlAjuste,
    formState: { errors: errorsAjuste, isSubmitting: isSubmittingAjuste },
  } = useForm({
    defaultValues: {
      porcentaje: '',
      id_marca: '',
      id_categoria: '',
      precioMin: '',
      precioMax: '',
    },
  });

  // Observar valores seleccionados de marca y categoría de forma reactiva (Modal Crear/Editar)
  const selectedIdMarca = useWatch({ control, name: 'id_marca' });
  const selectedIdCategoria = useWatch({ control, name: 'id_categoria' });

  // Observar valores seleccionados en Ajuste Masivo de forma reactiva
  const selectedAjusteIdMarca = useWatch({ control: controlAjuste, name: 'id_marca' });
  const selectedAjusteIdCategoria = useWatch({ control: controlAjuste, name: 'id_categoria' });

  // Texto visible en los inputs con autocompletado de los modales
  const [modalMarcaText, setModalMarcaText] = useState('');
  const [modalCategoriaText, setModalCategoriaText] = useState('');
  const [ajusteMarcaText, setAjusteMarcaText] = useState('');
  const [ajusteCategoriaText, setAjusteCategoriaText] = useState('');

  // Cargar listas de Marcas y Categorías para los selects
  const fetchAuxData = useCallback(async () => {
    try {
      setLoadingAux(true);
      const [resMarcas, resCategorias] = await Promise.all([
        api.get('/marcas?limit=100'),
        api.get('/categorias?limit=100'),
      ]);
      setMarcasList(resMarcas.data?.data || resMarcas.data || []);
      setCategoriasList(resCategorias.data?.data || resCategorias.data || []);
    } catch (err) {
      console.error('Error al cargar marcas y categorías:', err);
    } finally {
      setLoadingAux(false);
    }
  }, []);

  // GET /zapatos: Obtener listado con query parameters
  const fetchZapatos = useCallback(
    async (currentFilters) => {
      const activeFilters = currentFilters || filters;
      try {
        setLoading(true);
        setFetchError(null);

        const params = {};

        if (activeFilters.marca && activeFilters.marca.trim() !== '') {
          params.marca = activeFilters.marca.trim();
        }

        if (activeFilters.categoria && activeFilters.categoria.trim() !== '') {
          params.categoria = activeFilters.categoria.trim();
        }

        // Filtro de estado: 'true' -> activo: true, 'false' -> activo: false, 'todos' -> omitir
        if (activeFilters.activo === 'true' || activeFilters.activo === true) {
          params.activo = true;
        } else if (activeFilters.activo === 'false' || activeFilters.activo === false) {
          params.activo = false;
        }
        // Si está en 'todos' (o vacío/undefined), se omite la propiedad 'activo' para traer todo el catálogo histórico

        if (activeFilters.precioMin !== '' && !isNaN(Number(activeFilters.precioMin))) {
          params.precioMin = Number(activeFilters.precioMin);
        }

        if (activeFilters.precioMax !== '' && !isNaN(Number(activeFilters.precioMax))) {
          params.precioMax = Number(activeFilters.precioMax);
        }

        const activePage = activeFilters.page ? Number(activeFilters.page) : 1;
        const activeLimit = activeFilters.limit ? Number(activeFilters.limit) : 10;
        params.page = activePage;
        params.limit = Math.min(100, Math.max(1, activeLimit));

        // Paginación nativa en backend con { data, meta }
        const res = await api.get('/zapatos', { params });
        const pageList = Array.isArray(res.data) ? res.data : res.data?.data || [];
        const total = res.data?.meta?.total ?? pageList.length;
        const lastPage = res.data?.meta?.lastPage || Math.max(1, Math.ceil(total / activeLimit));

        setZapatos(pageList);
        setTotalItems(total);
        setTotalPages(lastPage);

        // Si no hay filtros aplicados, actualizamos también el totalGlobal
        const hasFilters = Boolean(
          params.marca ||
          params.categoria ||
          params.activo !== undefined ||
          params.precioMin !== undefined ||
          params.precioMax !== undefined
        );
        if (!hasFilters) {
          setTotalGlobal(total);
        }
      } catch (err) {
        console.error('Error al cargar zapatos:', err);
        const msg = err.response?.data?.message;
        setFetchError(
          Array.isArray(msg)
            ? msg.join(', ')
            : msg || 'No se pudo conectar con el servidor para obtener los zapatos.'
        );
      } finally {
        setLoading(false);
      }
    },
    [filters]
  );

  useEffect(() => {
    let isCancelled = false;

    async function loadInitial() {
      try {
        setLoading(true);
        setFetchError(null);

        const [resMarcas, resCategorias, resPage] = await Promise.all([
          api.get('/marcas?limit=100'),
          api.get('/categorias?limit=100'),
          api.get('/zapatos', { params: { page: 1, limit: 10 } }),
        ]);

        if (!isCancelled) {
          setMarcasList(resMarcas.data?.data || resMarcas.data || []);
          setCategoriasList(resCategorias.data?.data || resCategorias.data || []);

          const pageList = Array.isArray(resPage.data) ? resPage.data : resPage.data?.data || [];
          const total = resPage.data?.meta?.total ?? pageList.length;
          const lastPage = resPage.data?.meta?.lastPage || Math.max(1, Math.ceil(total / 10));

          setZapatos(pageList);
          setTotalItems(total);
          setTotalGlobal(total);
          setTotalPages(lastPage);
          setFetchError(null);
        }
      } catch (err) {
        if (!isCancelled) {
          console.error('Error al cargar datos iniciales:', err);
          const msg = err.response?.data?.message;
          setFetchError(
            Array.isArray(msg)
              ? msg.join(', ')
              : msg || 'No se pudo conectar con el servidor para obtener los zapatos.'
          );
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

  const handleFilterInputChange = (e) => {
    const { name, value } = e.target;
    setFilterInputs((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  // Botón "Buscar"
  const handleApplyFilters = (e) => {
    if (e) e.preventDefault();
    const newFilters = {
      ...filters,
      ...filterInputs,
      page: 1, // Reiniciar a la primera página al aplicar nuevos filtros
    };
    setFilters(newFilters);
    fetchZapatos(newFilters);
  };

  // Botón "Limpiar Filtros"
  const handleResetFilters = () => {
    const clearedInputs = {
      marca: '',
      categoria: '',
      activo: 'todos',
      precioMin: '',
      precioMax: '',
    };
    const clearedFilters = {
      ...clearedInputs,
      page: 1,
      limit: filters.limit,
    };
    setFilterInputs(clearedInputs);
    setFilters(clearedFilters);
    fetchZapatos(clearedFilters);
  };

  // Paginación: cambiar de página
  const handlePageChange = (newPage) => {
    if (newPage < 1) return;
    const updated = { ...filters, page: newPage };
    setFilters(updated);
    fetchZapatos(updated);
  };

  // Paginación: cambiar de registros por página
  const handleLimitChange = (newLimit) => {
    const updated = { ...filters, limit: newLimit, page: 1 };
    setFilters(updated);
    fetchZapatos(updated);
  };

  // Abrir Modal Crear
  const handleOpenCreate = () => {
    setModalMode('create');
    setSelectedZapato(null);
    setServerError('');
    reset({
      nombre_modelo: '',
      id_marca: '',
      id_categoria: '',
      precio_lista: '',
    });
    setModalMarcaText('');
    setModalCategoriaText('');
    // Si por alguna razón de red al inicio no se pudieron cargar las marcas o categorías,
    // al momento de abrir el modal reintenta traerlas para asegurar que los selects desplegables tengan opciones y no queden vacíos.
    if (marcasList.length === 0 || categoriasList.length === 0) {
      fetchAuxData();
    }
  };

  // Abrir Modal Editar
  const handleOpenEdit = (zapato) => {
    setModalMode('edit');
    setSelectedZapato(zapato);
    setServerError('');
    reset({
      nombre_modelo: zapato.nombre_modelo,
      id_marca: zapato.id_marca ? String(zapato.id_marca) : '',
      id_categoria: zapato.id_categoria ? String(zapato.id_categoria) : '',
      precio_lista: zapato.precio_lista,
    });
    setModalMarcaText(zapato.marcas?.nombre_marca || '');
    setModalCategoriaText(zapato.categorias?.nombre_categoria || '');
    if (marcasList.length === 0 || categoriasList.length === 0) {
      fetchAuxData();
    }
  };

  // Cerrar Modal Crear/Editar
  const handleCloseModal = () => {
    if (isSubmitting) return;
    setModalMode(null);
    setSelectedZapato(null);
    setServerError('');
    reset({
      nombre_modelo: '',
      id_marca: '',
      id_categoria: '',
      precio_lista: '',
    });
    setModalMarcaText('');
    setModalCategoriaText('');
  };

  // Abrir Modal Ajuste Masivo de Precios
  const handleOpenAjustarModal = () => {
    setIsAjustarModalOpen(true);
    setAjustarServerError('');
    resetAjuste({
      porcentaje: '',
      id_marca: '',
      id_categoria: '',
      precioMin: '',
      precioMax: '',
    });
    setAjusteMarcaText('');
    setAjusteCategoriaText('');
    if (marcasList.length === 0 || categoriasList.length === 0) {
      fetchAuxData();
    }
  };

  // Cerrar Modal Ajuste Masivo de Precios
  const handleCloseAjustarModal = () => {
    if (isSubmittingAjuste) return;
    setIsAjustarModalOpen(false);
    setAjustarServerError('');
    resetAjuste({
      porcentaje: '',
      id_marca: '',
      id_categoria: '',
      precioMin: '',
      precioMax: '',
    });
    setAjusteMarcaText('');
    setAjusteCategoriaText('');
  };

  // Validación interceptada para Ajuste Masivo cuando faltan campos obligatorios
  const onInvalidAjuste = () => {
    setAjustarServerError('Faltan completar campos obligatorios');
  };

  // PATCH /zapatos/ajustar-precios: Ejecutar ajuste masivo por porcentaje
  const onSubmitAjustarPrecios = async (data) => {
    setAjustarServerError('');

    if (
      data.porcentaje === '' ||
      data.porcentaje === null ||
      data.porcentaje === undefined ||
      isNaN(Number(data.porcentaje))
    ) {
      setAjustarServerError('Faltan completar campos obligatorios');
      return;
    }

    const payload = {
      porcentaje: Number(data.porcentaje),
    };

    if (payload.porcentaje === 0) {
      setAjustarServerError('El porcentaje no puede ser 0% (no generaría ningún cambio).');
      return;
    }

    if (data.id_marca && data.id_marca !== '') {
      payload.id_marca = Number(data.id_marca);
    }

    if (data.id_categoria && data.id_categoria !== '') {
      payload.id_categoria = Number(data.id_categoria);
    }

    if (data.precioMin !== '' && data.precioMin !== null && data.precioMin !== undefined && !isNaN(Number(data.precioMin))) {
      payload.precioMin = Number(data.precioMin);
    }

    if (data.precioMax !== '' && data.precioMax !== null && data.precioMax !== undefined && !isNaN(Number(data.precioMax))) {
      payload.precioMax = Number(data.precioMax);
    }

    try {
      const response = await api.patch('/zapatos/ajustar-precios', payload);
      const modificados = response.data?.zapatosModificados ?? 0;
      const mensaje = response.data?.message || 'Ajuste de precios completado con éxito';

      showToast(`${mensaje}. Zapatos actualizados: ${modificados}.`, 'success');
      handleCloseAjustarModal();
      fetchZapatos();
    } catch (err) {
      console.error('Error al realizar ajuste masivo de precios:', err);
      const msg = err.response?.data?.message || 'Error al procesar el ajuste masivo de precios.';
      setAjustarServerError(Array.isArray(msg) ? msg.join(', ') : msg);
    }
  };

  // Validación interceptada cuando faltan campos obligatorios
  const onInvalidZapato = () => {
    setServerError('Faltan completar campos obligatorios');
  };

  // POST /zapatos o PATCH /zapatos/:id
  const onSubmitZapato = async (data) => {
    setServerError('');

    const cleanNombre = (data.nombre_modelo || '').trim();
    const idMarca = parseInt(data.id_marca, 10);
    const idCategoria = parseInt(data.id_categoria, 10);
    const precio = parseFloat(data.precio_lista);

    if (
      !cleanNombre ||
      isNaN(idMarca) ||
      idMarca <= 0 ||
      isNaN(idCategoria) ||
      idCategoria <= 0 ||
      isNaN(precio) ||
      precio <= 0
    ) {
      setServerError('Faltan completar campos obligatorios');
      return;
    }

    // Transformación estricta de tipos numéricos requeridos por los DTOs del back
    const payload = {
      nombre_modelo: cleanNombre,
      id_marca: idMarca,
      id_categoria: idCategoria,
      precio_lista: precio,
    };

    try {
      if (modalMode === 'create') {
        await api.post('/zapatos', payload);
        showToast(`Zapato "${payload.nombre_modelo}" creado exitosamente.`, 'success');
      } else if (modalMode === 'edit') {
        await api.patch(`/zapatos/${selectedZapato.id_modelo}`, payload);
        showToast(`Zapato "${payload.nombre_modelo}" actualizado exitosamente.`, 'success');
      }

      handleCloseModal();
      fetchZapatos(); // Refrescar tabla con las relaciones completas
    } catch (err) {
      console.error('Error al guardar zapato:', err);
      const msg = err.response?.data?.message || 'Error al procesar la solicitud.';
      setServerError(Array.isArray(msg) ? msg.join(', ') : msg);
    }
  };

  // ───────────────────────────────────────────────────────────────────────────
  // ACCIONES ESPECÍFICAS POR FILA (Modales de Confirmación de Alto Impacto)
  // ───────────────────────────────────────────────────────────────────────────

  // 1. PATCH /zapatos/:id/inactivar (Inactivar con modal de confirmación)
  const handlePromptInactivar = (zapato) => {
    setConfirmModal({
      title: `¿Inactivar zapatos del modelo "${zapato.nombre_modelo}"?`,
      iconType: 'warning',
      details: [
        'El modelo quedará oculto del catálogo de zapatos.',
        'El stock físico en inventario permanecerá intacto para agotar existencias.',
      ],
      confirmText: 'Sí, inactivar zapatos',
      confirmClass: 'bg-amber-600 hover:bg-amber-700',
      action: async () => {
        setConfirmModal(null);
        try {
          setIsActionLoading(true);
          await api.patch(`/zapatos/${zapato.id_modelo}/inactivar`);
          showToast(`Zapato "${zapato.nombre_modelo}" inactivado exitosamente.`, 'success');
          fetchZapatos();
        } catch (err) {
          console.error('Error al inactivar zapato:', err);
          const msg = err.response?.data?.message || 'No se pudo inactivar el zapato.';
          showToast(Array.isArray(msg) ? msg.join(', ') : msg, 'error');
        } finally {
          setIsActionLoading(false);
        }
      },
    });
  };

  // 2. PATCH /zapatos/:id/activar (Reactivación con modal de confirmación)
  const handlePromptReactivar = (zapato) => {
    setConfirmModal({
      title: `¿Reactivar zapatos del modelo "${zapato.nombre_modelo}"?`,
      iconType: 'success',
      details: [
        'Se reactivará este modelo en el catálogo de zapatos.',
        'El modelo volverá a estar visible y disponible para operaciones de inventario.',
      ],
      confirmText: 'Sí, reactivar zapatos',
      confirmClass: 'bg-emerald-600 hover:bg-emerald-700',
      action: async () => {
        setConfirmModal(null);
        try {
          setIsActionLoading(true);
          await api.patch(`/zapatos/${zapato.id_modelo}/activar`);
          showToast(`Zapato "${zapato.nombre_modelo}" reactivado exitosamente.`, 'success');
          fetchZapatos();
        } catch (err) {
          console.error('Error al reactivar zapato:', err);
          const msg = err.response?.data?.message || 'No se pudo reactivar el zapato.';
          showToast(Array.isArray(msg) ? msg.join(', ') : msg, 'error');
        } finally {
          setIsActionLoading(false);
        }
      },
    });
  };

  // Formateador de moneda (ARS / pesos)
  const formatPrecio = (valor) => {
    const num = Number(valor);
    if (isNaN(num)) return '$ 0,00';
    return num.toLocaleString('es-AR', {
      style: 'currency',
      currency: 'ARS',
      minimumFractionDigits: 2,
    });
  };

  return (
    <div className="p-8 bg-gray-50 min-h-screen">
      {/* Toast Flotante */}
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
            onClick={() => setToast(null)}
            className="ml-2 hover:opacity-75 font-bold cursor-pointer text-base leading-none"
            aria-label="Cerrar notificación"
          >
            &times;
          </button>
        </div>
      )}

      {/* Cabecera Principal */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">Gestión de Zapatos</h1>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {/* Botón Ajuste Masivo de Precios */}
          <button
            onClick={handleOpenAjustarModal}
            className="inline-flex items-center justify-center gap-2 bg-white hover:bg-gray-100 text-gray-700 font-medium px-4 py-2.5 rounded-lg border border-gray-300 shadow-xs hover:shadow transition cursor-pointer"
          >
            <svg className="w-5 h-5 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <span>Ajuste masivo de precios</span>
          </button>

          {/* Botón Nuevo Zapato */}
          <button
            onClick={handleOpenCreate}
            className="inline-flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 text-white font-medium px-4 py-2.5 rounded-lg shadow hover:shadow-md transition cursor-pointer"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v16m8-8H4" />
            </svg>
            <span>Nuevo Zapato</span>
          </button>
        </div>
      </div>

      {/* Barra de Filtros Avanzados (GET /zapatos Query Parameters) */}
      <div className="mb-6 bg-white p-5 rounded-xl border border-gray-200 shadow-xs">
        <div className="flex items-center justify-between pb-3 mb-4 border-b border-gray-100">
          <div className="flex items-center gap-2 text-sm font-semibold text-gray-700">
            <svg className="w-4 h-4 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" />
            </svg>
            <span>Buscador</span>
          </div>
        </div>

        <form onSubmit={handleApplyFilters}>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
            {/* Filtro: Marca */}
            <div>
              <SearchableAutocompleteInput
                label="Marca"
                required={false}
                endpoint="/marcas"
                idField="id_marca"
                nameField="nombre_marca"
                idValue=""
                textValue={filterInputs.marca}
                initialOptions={marcasList.map((m) => ({ id: m.id_marca, name: m.nombre_marca }))}
                onSelect={({ name }) => {
                  setFilterInputs((prev) => ({
                    ...prev,
                    marca: name,
                  }));
                }}
                onTextChange={(val) => {
                  setFilterInputs((prev) => ({
                    ...prev,
                    marca: val,
                  }));
                }}
                placeholder="Ej: Nike, Puma..."
                emptyMessage="No hay marcas que coincidan con"
                optionalLabel="- Todas las marcas -"
                size="sm"
              />
            </div>

            {/* Filtro: Categoría */}
            <div>
              <SearchableAutocompleteInput
                label="Categoría"
                required={false}
                endpoint="/categorias"
                idField="id_categoria"
                nameField="nombre_categoria"
                idValue=""
                textValue={filterInputs.categoria}
                initialOptions={categoriasList.map((c) => ({ id: c.id_categoria, name: c.nombre_categoria }))}
                onSelect={({ name }) => {
                  setFilterInputs((prev) => ({
                    ...prev,
                    categoria: name,
                  }));
                }}
                onTextChange={(val) => {
                  setFilterInputs((prev) => ({
                    ...prev,
                    categoria: val,
                  }));
                }}
                placeholder="Ej: Running, Casual..."
                emptyMessage="No hay categorías que coincidan con"
                optionalLabel="-Todas las categorías-"
                size="sm"
              />
            </div>

            {/* Filtro: Estado Activo / Inactivo / Todos */}
            <div>
              <label htmlFor="filter-activo" className="block text-xs font-semibold text-gray-600 mb-1">
                Estado
              </label>
              <select
                id="filter-activo"
                name="activo"
                value={filterInputs.activo}
                onChange={handleFilterInputChange}
                className="w-full px-3 py-1.5 text-xs bg-gray-50 border border-gray-300 rounded-lg text-gray-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition cursor-pointer"
              >
                <option value="todos">Todos</option>
                <option value="true">Activos</option>
                <option value="false">Inactivos</option>
              </select>
            </div>

            {/* Filtro: Precio Mínimo */}
            <div>
              <label htmlFor="filter-precioMin" className="block text-xs font-semibold text-gray-600 mb-1">
                Precio mín ($)
              </label>
              <input
                id="filter-precioMin"
                type="number"
                name="precioMin"
                min="0"
                step="any"
                value={filterInputs.precioMin}
                onChange={handleFilterInputChange}
                onInvalid={(e) => {
                  if (e.target.validity.rangeUnderflow) {
                    e.target.setCustomValidity('El valor debe ser mayor o igual a 0.');
                  } else if (e.target.validity.badInput) {
                    e.target.setCustomValidity('Ingresá un número válido.');
                  } else {
                    e.target.setCustomValidity('');
                  }
                }}
                onInput={(e) => e.target.setCustomValidity('')}
                placeholder="$ 0.00"
                className="w-full px-3 py-1.5 text-xs bg-gray-50 border border-gray-300 rounded-lg text-gray-800 placeholder-gray-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition"
              />
            </div>

            {/* Filtro: Precio Máximo */}
            <div>
              <label htmlFor="filter-precioMax" className="block text-xs font-semibold text-gray-600 mb-1">
                Precio máx ($)
              </label>
              <input
                id="filter-precioMax"
                type="number"
                name="precioMax"
                min="0"
                step="any"
                value={filterInputs.precioMax}
                onChange={handleFilterInputChange}
                onInvalid={(e) => {
                  if (e.target.validity.rangeUnderflow) {
                    e.target.setCustomValidity('El valor debe ser mayor o igual a 0.');
                  } else if (e.target.validity.badInput) {
                    e.target.setCustomValidity('Ingresá un número válido.');
                  } else {
                    e.target.setCustomValidity('');
                  }
                }}
                onInput={(e) => e.target.setCustomValidity('')}
                placeholder="Sin límite"
                className="w-full px-3 py-1.5 text-xs bg-gray-50 border border-gray-300 rounded-lg text-gray-800 placeholder-gray-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition"
              />
            </div>
          </div>

          {/* Botones de Acción de Filtros */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 mt-4 pt-3 border-t border-gray-100">
            <TotalIndicator
              total={
                (filters.marca?.trim() ||
                filters.categoria?.trim() ||
                (filters.activo !== 'todos' && filters.activo !== undefined && filters.activo !== '') ||
                filters.precioMin !== '' ||
                filters.precioMax !== '')
                  ? totalItems
                  : (totalGlobal || totalItems)
              }
              totalGlobal={totalGlobal || totalItems}
              hasFilters={Boolean(
                filters.marca?.trim() ||
                filters.categoria?.trim() ||
                (filters.activo !== 'todos' && filters.activo !== undefined && filters.activo !== '') ||
                filters.precioMin !== '' ||
                filters.precioMax !== ''
              )}
              singular="modelo"
              plural="modelos"
              gender="m"
            />

            <div className="flex items-center justify-end gap-2">
              <button
                type="submit"
                disabled={loading}
                className="inline-flex items-center justify-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white font-medium py-2 px-4 rounded-lg shadow-xs hover:shadow transition cursor-pointer text-sm whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
                <span>Buscar</span>
              </button>

              <button
                type="button"
                onClick={handleResetFilters}
                disabled={loading}
                className="inline-flex items-center justify-center gap-1.5 bg-white hover:bg-gray-100 text-gray-700 font-medium py-2 px-3.5 rounded-lg border border-gray-300 shadow-xs hover:shadow transition cursor-pointer text-sm whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed"
                title="Restablecer filtros"
              >
                <svg className="w-4 h-4 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                </svg>
                <span>Limpiar filtros</span>
              </button>
            </div>
          </div>
        </form>
      </div>

      {/* Error de Conexión */}
      {fetchError && (
        <div className="mb-6 p-4 bg-red-50 border-l-4 border-red-500 rounded-r-lg flex items-center justify-between">
          <div className="flex items-center gap-3 text-red-700 text-sm">
            <svg className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <span>{fetchError}</span>
          </div>
          <button
            onClick={() => fetchZapatos()}
            className="text-sm font-medium text-red-700 hover:text-red-900 underline cursor-pointer"
          >
            Reintentar
          </button>
        </div>
      )}

      {/* Tabla Principal */}
      <div className="bg-white shadow-md rounded-xl overflow-hidden border border-gray-200">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-800">
            <tr>
              <th className="w-20 px-6 py-3.5 text-left text-xs font-semibold text-gray-100 uppercase tracking-wider">
                ID
              </th>
              <th className="px-6 py-3.5 text-left text-xs font-semibold text-gray-100 uppercase tracking-wider">
                Modelo
              </th>
              <th className="px-6 py-3.5 text-left text-xs font-semibold text-gray-100 uppercase tracking-wider">
                Marca
              </th>
              <th className="px-6 py-3.5 text-left text-xs font-semibold text-gray-100 uppercase tracking-wider">
                Categoría
              </th>
              <th className="px-6 py-3.5 text-right text-xs font-semibold text-gray-100 uppercase tracking-wider">
                Precio
              </th>
              <th className="w-28 px-6 py-3.5 text-center text-xs font-semibold text-gray-100 uppercase tracking-wider">
                Estado
              </th>
              <th className="w-48 px-6 py-3.5 text-right text-xs font-semibold text-gray-100 uppercase tracking-wider">
                Acciones
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200 bg-white">
            {loading ? (
              <tr>
                <td colSpan="7" className="px-6 py-12 text-center text-gray-500">
                  <div className="flex flex-col items-center justify-center gap-3">
                    <div className="w-7 h-7 border-3 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
                    <span className="text-sm">Cargando catálogo de zapatos...</span>
                  </div>
                </td>
              </tr>
            ) : zapatos.length === 0 ? (
              <tr>
                <td colSpan="7" className="px-6 py-12 text-center text-gray-500">
                  <div className="flex flex-col items-center justify-center gap-2">
                    <svg className="w-10 h-10 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4" />
                    </svg>
                    <p className="font-medium text-gray-700">No se encontraron modelos de zapatos con los filtros actuales.</p>
                    <p className="text-xs text-gray-400">Podés limpiar los filtros o registrar un nuevo modelo con "+ Nuevo Zapato".</p>
                    <button
                      onClick={handleResetFilters}
                      className="mt-2 text-xs text-blue-600 hover:underline font-medium cursor-pointer"
                    >
                      Restablecer filtros de búsqueda
                    </button>
                  </div>
                </td>
              </tr>
            ) : (
              zapatos.map((zapato) => (
                <tr key={zapato.id_modelo} className="hover:bg-gray-50/80 transition-colors">
                  {/* ID */}
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900 font-semibold">
                    <span className="inline-block px-2 py-0.5 bg-gray-100 text-gray-700 rounded text-xs font-mono">
                      #{zapato.id_modelo}
                    </span>
                  </td>

                  {/* Nombre del Modelo */}
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-800 font-semibold">
                    {zapato.nombre_modelo}
                  </td>

                  {/* Marca */}
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-gray-100 text-gray-800 border border-gray-200">
                      <svg className="w-3 h-3 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" />
                      </svg>
                      {zapato.marcas?.nombre_marca || `Marca #${zapato.id_marca}`}
                    </span>
                  </td>

                  {/* Categoría */}
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-blue-50 text-blue-800 border border-blue-200">
                      <svg className="w-3 h-3 text-blue-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
                      </svg>
                      {zapato.categorias?.nombre_categoria || `Categoría #${zapato.id_categoria}`}
                    </span>
                  </td>

                  {/* Precio de Lista */}
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-right font-mono font-bold text-gray-900">
                    {formatPrecio(zapato.precio_lista)}
                  </td>

                  {/* Estado */}
                  <td className="px-6 py-4 whitespace-nowrap text-center text-xs">
                    {zapato.activo ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                        Activo
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full font-medium bg-gray-100 text-gray-600 border border-gray-300">
                        <span className="w-1.5 h-1.5 rounded-full bg-gray-400"></span>
                        Inactivo
                      </span>
                    )}
                  </td>

                  {/* Acciones */}
                  <td className="px-6 py-4 whitespace-nowrap text-right text-sm">
                    <div className="flex items-center justify-end gap-1.5">
                      {/* Botón Editar (PATCH /zapatos/:id) */}
                      <button
                        onClick={() => handleOpenEdit(zapato)}
                        title="Editar modelo de zapato"
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-md transition cursor-pointer border border-blue-200"
                      >
                        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                        </svg>
                        <span>Editar</span>
                      </button>

                      {/* Botón Inactivar (PATCH /zapatos/:id/inactivar - con confirmación modal) */}
                      {zapato.activo ? (
                        <button
                          onClick={() => handlePromptInactivar(zapato)}
                          disabled={isActionLoading}
                          title="Inactivar zapato (baja lógica)"
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-amber-700 bg-amber-50 hover:bg-amber-100 rounded-md transition cursor-pointer border border-amber-200 disabled:opacity-50"
                        >
                          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636" />
                          </svg>
                          <span>Inactivar</span>
                        </button>
                      ) : (
                        <button
                          onClick={() => handlePromptReactivar(zapato)}
                          disabled={isActionLoading}
                          title="Reactivar zapato en el catálogo"
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded-md transition cursor-pointer border border-emerald-200 disabled:opacity-50"
                        >
                          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                          </svg>
                          <span>Reactivar</span>
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>

        {/* Barra de Paginación Unificada */}
        <Pagination
          currentPage={filters.page}
          totalPages={totalPages || Math.max(1, Math.ceil(totalItems / filters.limit))}
          itemsPerPage={filters.limit}
          onPageChange={handlePageChange}
          onLimitChange={handleLimitChange}
          disabled={loading}
        />
      </div>

      {/* MODAL: Crear / Editar Zapato (POST /zapatos ó PATCH /zapatos/:id) */}
      {modalMode && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
          onClick={handleCloseModal}
        >
          <div
            className="bg-white rounded-xl shadow-2xl w-full max-w-lg overflow-hidden transform transition-all border border-gray-100"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="px-6 py-4 bg-gray-900 text-white flex justify-between items-center">
              <h2 className="text-lg font-semibold flex items-center gap-2">
                {modalMode === 'create' ? (
                  <>
                    <svg className="w-5 h-5 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v16m8-8H4" />
                    </svg>
                    <span>Nuevo Zapato</span>
                  </>
                ) : (
                  <>
                    <svg className="w-5 h-5 text-amber-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                    </svg>
                    <span>Editar Zapato</span>
                  </>
                )}
              </h2>
              <button
                type="button"
                onClick={handleCloseModal}
                disabled={isSubmitting}
                className="text-gray-400 hover:text-white text-2xl leading-none font-bold cursor-pointer"
                aria-label="Cerrar modal"
              >
                &times;
              </button>
            </div>

            {/* Modal Form */}
            <form onSubmit={handleSubmit(onSubmitZapato, onInvalidZapato)} noValidate className="p-6">
              {serverError && (
                <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg flex items-start gap-2">
                  <svg className="w-5 h-5 text-red-500 shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <span>{serverError}</span>
                </div>
              )}

              <div className="space-y-4">
                {/* 1. Nombre del modelo */}
                <div>
                  <label
                    htmlFor="nombre_modelo"
                    className="block text-sm font-semibold text-gray-700 mb-1"
                  >
                    Modelo <span className="text-red-500">*</span>
                  </label>
                  <input
                    id="nombre_modelo"
                    type="text"
                    placeholder="Ej: Air Max 90, Ultraboost, Classic..."
                    autoFocus
                    disabled={isSubmitting}
                    {...register('nombre_modelo', {
                      required: 'El nombre del modelo es obligatorio.',
                      maxLength: {
                        value: 100,
                        message: 'El nombre no puede superar los 100 caracteres.',
                      },
                      validate: (val) => {
                        if (val && val.trim().length === 0) return 'El nombre no puede contener solo espacios.';
                        return true;
                      },
                    })}
                    className="w-full px-3.5 py-2.5 border border-gray-300 rounded-lg text-gray-800 placeholder-gray-400 text-sm focus:outline-none focus:ring-2 focus:ring-blue-200 focus:border-blue-600 transition"
                  />
                  {errors.nombre_modelo && errors.nombre_modelo.type !== 'required' && (
                    <p className="text-red-500 text-xs mt-1">{errors.nombre_modelo.message}</p>
                  )}
                </div>

                {/* 2. Buscador con Autocompletado: Marca*/}
                <div>
                  <input
                    type="hidden"
                    {...register('id_marca', {
                      required: 'Debés seleccionar una marca.',
                      validate: (val) => {
                        if (!val && modalMarcaText.trim() !== '') return 'Seleccioná una marca válida de la lista.';
                        if (val && Number(val) <= 0) return 'Seleccioná una marca válida.';
                        return true;
                      },
                    })}
                  />
                  <SearchableAutocompleteInput
                    label="Marca"
                    required
                    endpoint="/marcas"
                    idField="id_marca"
                    nameField="nombre_marca"
                    idValue={selectedIdMarca}
                    textValue={modalMarcaText}
                    initialOptions={marcasList.map((m) => ({ id: m.id_marca, name: m.nombre_marca }))}
                    onSelect={({ id, name }) => {
                      setValue('id_marca', id, { shouldValidate: true });
                      setModalMarcaText(name);
                    }}
                    onTextChange={(val) => {
                      setModalMarcaText(val);
                    }}
                    placeholder="Ej: Nike, Adidas..."
                    disabled={isSubmitting || loadingAux}
                    emptyMessage="No se encontraron marcas para"
                  />
                  {errors.id_marca && errors.id_marca.type !== 'required' && (
                    <p className="text-red-500 text-xs mt-1">{errors.id_marca.message}</p>
                  )}
                </div>

                {/* 3. Buscador con Autocompletado: Categoría (Requisitos 1 y 2) */}
                <div>
                  <input
                    type="hidden"
                    {...register('id_categoria', {
                      required: 'Debés seleccionar una categoría.',
                      validate: (val) => {
                        if (!val && modalCategoriaText.trim() !== '') return 'Seleccioná una categoría válida de la lista.';
                        if (val && Number(val) <= 0) return 'Seleccioná una categoría válida.';
                        return true;
                      },
                    })}
                  />
                  <SearchableAutocompleteInput
                    label="Categoría"
                    required
                    endpoint="/categorias"
                    idField="id_categoria"
                    nameField="nombre_categoria"
                    idValue={selectedIdCategoria}
                    textValue={modalCategoriaText}
                    initialOptions={categoriasList.map((c) => ({ id: c.id_categoria, name: c.nombre_categoria }))}
                    onSelect={({ id, name }) => {
                      setValue('id_categoria', id, { shouldValidate: true });
                      setModalCategoriaText(name);
                    }}
                    onTextChange={(val) => {
                      setModalCategoriaText(val);
                    }}
                    placeholder="Ej: Running, Urbana..."
                    disabled={isSubmitting || loadingAux}
                    emptyMessage="No se encontraron categorías para"
                  />
                  {errors.id_categoria && errors.id_categoria.type !== 'required' && (
                    <p className="text-red-500 text-xs mt-1">{errors.id_categoria.message}</p>
                  )}
                </div>

                {/* 4. Precio de lista */}
                <div>
                  <label
                    htmlFor="precio_lista"
                    className="block text-sm font-semibold text-gray-700 mb-1"
                  >
                    Precio <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-gray-400 font-semibold text-sm">
                      $
                    </span>
                    <input
                      id="precio_lista"
                      type="number"
                      step="0.01"
                      min="0.01"
                      placeholder="0.00"
                      disabled={isSubmitting}
                      {...register('precio_lista', {
                        required: 'El precio de lista es obligatorio.',
                        validate: (val) => {
                          if (val === '' || val === null || val === undefined) return true;
                          const num = Number(val);
                          if (isNaN(num)) return 'Debe ser un valor numérico válido.';
                          if (num < 0) return 'No se permiten números negativos.';
                          if (num === 0) return 'El precio debe ser mayor a 0.';
                          return true;
                        },
                      })}
                      onInvalid={(e) => {
                        if (e.target.validity.rangeUnderflow) {
                          e.target.setCustomValidity('El valor debe ser mayor o igual a 0.01.');
                        } else if (e.target.validity.valueMissing) {
                          e.target.setCustomValidity('El precio de lista es obligatorio.');
                        } else if (e.target.validity.badInput) {
                          e.target.setCustomValidity('Ingresá un número válido.');
                        } else {
                          e.target.setCustomValidity('');
                        }
                      }}
                      onInput={(e) => e.target.setCustomValidity('')}
                      className="w-full pl-8 pr-3.5 py-2.5 border border-gray-300 rounded-lg text-gray-800 placeholder-gray-400 text-sm focus:outline-none focus:ring-2 focus:ring-blue-200 focus:border-blue-600 transition font-mono"
                    />
                  </div>
                  {errors.precio_lista && errors.precio_lista.type !== 'required' && (
                    <p className="text-red-500 text-xs mt-1">{errors.precio_lista.message}</p>
                  )}
                </div>
              </div>

              {/* Botones del Modal */}
              <div className="flex justify-end gap-3 pt-6 mt-6 border-t border-gray-100">
                <button
                  type="button"
                  onClick={handleCloseModal}
                  disabled={isSubmitting}
                  className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg transition cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-5 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow transition flex items-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {isSubmitting ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                      <span>Guardando...</span>
                    </>
                  ) : (
                    <span>{modalMode === 'create' ? 'Guardar Zapato' : 'Actualizar Zapato'}</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Ajuste Masivo de Precios (PATCH /zapatos/ajustar-precios) */}
      {isAjustarModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/50 backdrop-blur-xs overflow-y-auto"
          onClick={handleCloseAjustarModal}
        >
          <div
            className="bg-white rounded-xl shadow-2xl w-full max-w-lg max-h-[92vh] flex flex-col overflow-hidden border border-gray-100 my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="px-5 py-3.5 bg-gray-900 text-white flex justify-between items-center shrink-0">
              <h2 className="text-base sm:text-lg font-semibold flex items-center gap-2">
                <svg className="w-5 h-5 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <span>Ajuste masivo de Precios</span>
              </h2>
              <button
                type="button"
                onClick={handleCloseAjustarModal}
                disabled={isSubmittingAjuste}
                className="text-gray-400 hover:text-white text-2xl leading-none font-bold cursor-pointer"
                aria-label="Cerrar modal"
              >
                &times;
              </button>
            </div>

            {/* Modal Form */}
            <form onSubmit={handleSubmitAjuste(onSubmitAjustarPrecios, onInvalidAjuste)} noValidate className="flex flex-col flex-1 min-h-0 overflow-hidden">
              <div className="p-5 overflow-y-auto space-y-3.5 flex-1">
                {ajustarServerError && (
                  <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg flex items-start gap-2">
                    <svg className="w-5 h-5 text-red-500 shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    <span>{ajustarServerError}</span>
                  </div>
                )}

                <p className="text-xs text-gray-500">
                  Modificá de forma porcentual los precios de lista de todos los zapatos o filtrando por marca, categoría y/o rango de precio.
                </p>

                {/* 1. Input Porcentaje */}
                <div>
                  <label
                    htmlFor="ajuste_porcentaje"
                    className="block text-sm font-semibold text-gray-700 mb-1"
                  >
                    Porcentaje de ajuste (%) <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <input
                      id="ajuste_porcentaje"
                      type="number"
                      step="any"
                      min="-99"
                      max="1000"
                      placeholder="Ej: 15 (aumento) o -10 (descuento)"
                      autoFocus
                      disabled={isSubmittingAjuste}
                      {...registerAjuste('porcentaje', {
                        required: 'El porcentaje es obligatorio.',
                        validate: (val) => {
                          const num = Number(val);
                          if (val === '' || isNaN(num)) return 'Debe ingresar un valor numérico.';
                          if (num === 0) return 'El porcentaje no puede ser 0% (no generaría ningún cambio).';
                          if (num < -99) return 'El porcentaje no puede ser menor a -99%.';
                          if (num > 1000) return 'El porcentaje no puede ser mayor a 1000%.';
                          return true;
                        },
                      })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-gray-800 placeholder-gray-400 text-sm focus:outline-none focus:ring-2 focus:ring-blue-200 focus:border-blue-600 transition"
                    />
                    <span className="absolute inset-y-0 right-0 pr-3.5 flex items-center pointer-events-none text-gray-400 font-bold text-sm">
                      %
                    </span>
                  </div>
                  {errorsAjuste?.porcentaje && errorsAjuste.porcentaje.type !== 'required' && (
                    <p className="text-red-500 text-xs mt-1">{errorsAjuste.porcentaje.message}</p>
                  )}
                  <p className="text-[11px] text-gray-400 mt-1">
                    Positivo para aumento (+10%), negativo para descuento (-15%). Rango: -99% a +1000%.
                  </p>
                </div>

                {/* 2 & 3. Marca y Categoría en 2 Columnas */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <input
                      type="hidden"
                      {...registerAjuste('id_marca', {
                        validate: (val) => {
                          if (!val && ajusteMarcaText.trim() !== '') return 'Seleccioná una marca válida de la lista.';
                          return true;
                        },
                      })}
                    />
                    <SearchableAutocompleteInput
                      label="Marca"
                      required={false}
                      endpoint="/marcas"
                      idField="id_marca"
                      nameField="nombre_marca"
                      idValue={selectedAjusteIdMarca}
                      textValue={ajusteMarcaText}
                      initialOptions={marcasList.map((m) => ({ id: m.id_marca, name: m.nombre_marca }))}
                      onSelect={({ id, name }) => {
                        setValueAjuste('id_marca', id, { shouldValidate: true });
                        setAjusteMarcaText(name);
                      }}
                      onTextChange={(val) => {
                        setAjusteMarcaText(val);
                      }}
                      placeholder="Todas las marcas..."
                      disabled={isSubmittingAjuste || loadingAux}
                      emptyMessage="No se encontraron marcas para"
                      optionalLabel="-- Todas las marcas --"
                    />
                    {errorsAjuste?.id_marca && errorsAjuste.id_marca.type !== 'required' && (
                      <p className="text-red-500 text-xs mt-1">{errorsAjuste.id_marca.message}</p>
                    )}
                  </div>

                  <div>
                    <input
                      type="hidden"
                      {...registerAjuste('id_categoria', {
                        validate: (val) => {
                          if (!val && ajusteCategoriaText.trim() !== '') return 'Seleccioná una categoría válida de la lista.';
                          return true;
                        },
                      })}
                    />
                    <SearchableAutocompleteInput
                      label="Categoría"
                      required={false}
                      endpoint="/categorias"
                      idField="id_categoria"
                      nameField="nombre_categoria"
                      idValue={selectedAjusteIdCategoria}
                      textValue={ajusteCategoriaText}
                      initialOptions={categoriasList.map((c) => ({ id: c.id_categoria, name: c.nombre_categoria }))}
                      onSelect={({ id, name }) => {
                        setValueAjuste('id_categoria', id, { shouldValidate: true });
                        setAjusteCategoriaText(name);
                      }}
                      onTextChange={(val) => {
                        setAjusteCategoriaText(val);
                      }}
                      placeholder="Todas las categorías..."
                      disabled={isSubmittingAjuste || loadingAux}
                      emptyMessage="No se encontraron categorías para"
                      optionalLabel="-Todas las categorías-"
                    />
                    {errorsAjuste?.id_categoria && errorsAjuste.id_categoria.type !== 'required' && (
                      <p className="text-red-500 text-xs mt-1">{errorsAjuste.id_categoria.message}</p>
                    )}
                  </div>
                </div>

                {/* 4. Rango de precios en 2 Columnas */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {/* Precio mínimo */}
                  <div>
                    <label
                      htmlFor="ajuste_precioMin"
                      className="block text-sm font-semibold text-gray-700 mb-1"
                    >
                      Precio mínimo <span className="text-xs font-normal text-gray-400"></span>
                    </label>
                    <div className="relative">
                      <span className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400 font-semibold text-xs">
                        $
                      </span>
                      <input
                        id="ajuste_precioMin"
                        type="number"
                        min="0"
                        step="any"
                        placeholder="0"
                        disabled={isSubmittingAjuste}
                        {...registerAjuste('precioMin', {
                          validate: (val) => {
                            if (val === '' || val === null || val === undefined) return true;
                            const num = Number(val);
                            if (isNaN(num)) return 'Debe ser un número válido.';
                            if (num < 0) return 'No se permiten números negativos.';
                            return true;
                          },
                        })}
                        onInvalid={(e) => {
                          if (e.target.validity.rangeUnderflow) {
                            e.target.setCustomValidity('No se permiten números negativos.');
                          } else {
                            e.target.setCustomValidity('');
                          }
                        }}
                        onInput={(e) => e.target.setCustomValidity('')}
                        className="w-full pl-7 pr-3 py-2 border border-gray-300 rounded-lg text-gray-800 placeholder-gray-400 text-sm focus:outline-none focus:ring-2 focus:ring-blue-200 focus:border-blue-600 transition"
                      />
                    </div>
                    {errorsAjuste?.precioMin && errorsAjuste.precioMin.type !== 'required' && (
                      <p className="text-red-500 text-xs mt-1">{errorsAjuste.precioMin.message}</p>
                    )}
                  </div>

                  {/* Precio máximo */}
                  <div>
                    <label
                      htmlFor="ajuste_precioMax"
                      className="block text-sm font-semibold text-gray-700 mb-1"
                    >
                      Precio máximo <span className="text-xs font-normal text-gray-400"></span>
                    </label>
                    <div className="relative">
                      <span className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400 font-semibold text-xs">
                        $
                      </span>
                      <input
                        id="ajuste_precioMax"
                        type="number"
                        min="0"
                        step="any"
                        placeholder="Sin tope"
                        disabled={isSubmittingAjuste}
                        {...registerAjuste('precioMax', {
                          validate: (val) => {
                            if (val === '' || val === null || val === undefined) return true;
                            const num = Number(val);
                            if (isNaN(num)) return 'Debe ser un número válido.';
                            if (num < 0) return 'No se permiten números negativos.';
                            return true;
                          },
                        })}
                        onInvalid={(e) => {
                          if (e.target.validity.rangeUnderflow) {
                            e.target.setCustomValidity('No se permiten números negativos.');
                          } else {
                            e.target.setCustomValidity('');
                          }
                        }}
                        onInput={(e) => e.target.setCustomValidity('')}
                        className="w-full pl-7 pr-3 py-2 border border-gray-300 rounded-lg text-gray-800 placeholder-gray-400 text-sm focus:outline-none focus:ring-2 focus:ring-blue-200 focus:border-blue-600 transition"
                      />
                    </div>
                    {errorsAjuste?.precioMax && errorsAjuste.precioMax.type !== 'required' && (
                      <p className="text-red-500 text-xs mt-1">{errorsAjuste.precioMax.message}</p>
                    )}
                  </div>
                </div>

                {/* 5. Aviso de Seguridad */}
                <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-800 flex items-start gap-2.5">
                  <svg className="w-4 h-4 shrink-0 text-amber-600 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                  </svg>
                  <div>
                    <span className="font-semibold text-amber-900">Atención: </span>
                    <span>Esto modificará el precio de todos los zapatos que coincidan con los filtros seleccionados.</span>
                  </div>
                </div>
              </div>

              {/* Botones Fijos al Fondo */}
              <div className="flex justify-end gap-3 px-5 py-3.5 bg-gray-50 border-t border-gray-100 shrink-0">
                <button
                  type="button"
                  onClick={handleCloseAjustarModal}
                  disabled={isSubmittingAjuste}
                  className="px-4 py-2 text-sm font-medium text-gray-700 bg-white hover:bg-gray-100 border border-gray-300 rounded-lg transition cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingAjuste}
                  className="px-5 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow transition flex items-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {isSubmittingAjuste ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                      <span>Aplicando ajuste...</span>
                    </>
                  ) : (
                    <span>Aplicar Ajuste</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL DE CONFIRMACIÓN: Inactivar / Reactivar */}
      {confirmModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
          onClick={() => !isActionLoading && setConfirmModal(null)}
        >
          <div
            className="bg-white rounded-xl shadow-2xl w-full max-w-md overflow-hidden transform transition-all border border-gray-100"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-6">
              <div className="flex items-start gap-4 mb-4">
                {confirmModal.iconType === 'danger' && (
                  <div className="w-11 h-11 rounded-full bg-red-100 flex items-center justify-center text-red-600 shrink-0">
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                    </svg>
                  </div>
                )}
                {confirmModal.iconType === 'warning' && (
                  <div className="w-11 h-11 rounded-full bg-amber-100 flex items-center justify-center text-amber-600 shrink-0">
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                    </svg>
                  </div>
                )}
                {confirmModal.iconType === 'success' && (
                  <div className="w-11 h-11 rounded-full bg-emerald-100 flex items-center justify-center text-emerald-600 shrink-0">
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                  </div>
                )}
                <div>
                  <h3 className="text-base font-bold text-gray-900 leading-snug">
                    {confirmModal.title}
                  </h3>
                  {confirmModal.subtitle && (
                    <p className="text-xs text-gray-500 mt-0.5">{confirmModal.subtitle}</p>
                  )}
                </div>
              </div>

              {confirmModal.details && confirmModal.details.length > 0 && (
                <div className="bg-gray-50 rounded-lg p-3 text-xs text-gray-700 space-y-1 mb-6 border border-gray-100">
                  {confirmModal.details.map((detail, index) => (
                    <p key={index}>• {detail}</p>
                  ))}
                </div>
              )}

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setConfirmModal(null)}
                  disabled={isActionLoading}
                  className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg transition cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={confirmModal.action}
                  disabled={isActionLoading}
                  className={`px-4 py-2 text-sm font-medium text-white rounded-lg shadow transition flex items-center gap-2 cursor-pointer disabled:opacity-50 ${confirmModal.confirmClass}`}
                >
                  {isActionLoading ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                      <span>Procesando...</span>
                    </>
                  ) : (
                    <span>{confirmModal.confirmText}</span>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
