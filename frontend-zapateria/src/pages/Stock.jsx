import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useForm } from 'react-hook-form';
import api from '../api/axiosConfig';

// ─────────────────────────────────────────────────────────────────────────────
// Componente: SearchableAutocompleteInput
// Input de texto con autocompletado en tiempo real que consulta al backend al tipear,
// limita las sugerencias a un máximo de 3 resultados
// y gestiona el guardado del ID numérico para el filtro dependiente.
// ─────────────────────────────────────────────────────────────────────────────
function SearchableAutocompleteInput({
  label,
  required = false,
  endpoint, // Endpoint a consultar en backend (ej: '/marcas' o '/zapatos')
  queryParams = null, // Parámetros adicionales (ej: { marca: brandName })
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
  disabledPlaceholder = 'Seleccioná primero una marca...',
  optionalLabel = null,
  maxSuggestions = 3,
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

        // Limitar a máximo 3 sugerencias en el menú desplegable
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

    if (idValue) {
      if (onSelect) onSelect({ id: '', name: val });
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
      if (onSelect) onSelect({ id: numId, name: opt.name });
    } else {
      if (onSelect) onSelect({ id: '', name: '' });
    }
    setIsOpen(false);
  };

  const handleClear = (e) => {
    e.stopPropagation();
    if (onSelect) onSelect({ id: '', name: '' });
    if (onTextChange) onTextChange('');
    setIsOpen(false);
  };

  return (
    <div className="relative" ref={containerRef}>
      {label && (
        <label className="block text-xs font-semibold text-gray-700 mb-1">
          {label} {required && <span className="text-red-500">*</span>}
        </label>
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

      {error && (
        <p className="text-xs text-red-600 mt-1 font-medium">
          {error}
        </p>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Pantalla Principal: Stock
// ─────────────────────────────────────────────────────────────────────────────
export default function Stock() {
  const [zapatosList, setZapatosList] = useState([]);
  
  // Datos del inventario/stock recibidos del backend
  const [stockList, setStockList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState(null);

  // Modal de Confirmación personalizado
  const [confirmModal, setConfirmModal] = useState(null);
  const [isActionLoading, setIsActionLoading] = useState(false);

  const [toast, setToast] = useState(null);

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => {
      setToast(null);
    }, 4500);
  };

  // Formulario de Filtros de la Barra Superior
  const [formFilters, setFormFilters] = useState({
    id_marca: '',
    marcaText: '',
    id_modelo: '',
    modeloText: '',
    talle: '',
    cantidad: '',
  });

  // Filtros aplicados efectivamente en la consulta
  const [appliedFilters, setAppliedFilters] = useState({
    id_marca: '',
    marcaText: '',
    id_modelo: '',
    modeloText: '',
    talle: '',
    cantidad: '',
  });

  // Paginación
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [serverTotalPages, setServerTotalPages] = useState(null);

  // Diccionario memorizado para mapear id_modelo -> objeto zapato
  const zapatosMap = useMemo(() => {
    const map = new Map();
    zapatosList.forEach((zapato) => {
      map.set(Number(zapato.id_modelo), zapato);
    });
    return map;
  }, [zapatosList]);

  // ───────────────────────────────────────────────────────────────────────────
  // Consulta de Stock (Axios)
  // Usa:
  // - GET /stock/modelo/{id_modelo} si se seleccionó un modelo
  // - GET /stock si no se filtró por modelo
  // ───────────────────────────────────────────────────────────────────────────
  const fetchStock = useCallback(
    async (filtersToUse, pageToFetch = 1, limitToUse = 10) => {
      const activeFilters = filtersToUse || appliedFilters;
      const activeLimit = limitToUse || pageSize;
      try {
        setLoading(true);
        setFetchError(null);

        const params = {
          page: Number(pageToFetch),
          limit: Number(activeLimit),
        };

        let response;
        if (activeFilters.id_modelo) {
          // Endpoint 1: GET /stock/modelo/{id_modelo}
          response = await api.get(`/stock/modelo/${activeFilters.id_modelo}`, { params });
        } else {
          // Endpoint 2: GET /stock (listado general)
          response = await api.get('/stock', { params });
        }

        // Manejo flexible de respuesta (sea un array directo o un objeto con meta de paginación)
        const rawData = Array.isArray(response.data)
          ? response.data
          : response.data?.data || [];

        setStockList(rawData);
        setServerTotalPages(response.data?.meta?.lastPage || null);
        setCurrentPage(pageToFetch);
      } catch (err) {
        console.error('Error al consultar stock:', err);
        const msg =
          err.response?.data?.message ||
          'No se pudo conectar con el servidor para obtener los registros de stock.';
        setFetchError(Array.isArray(msg) ? msg.join(', ') : msg);
        setStockList([]);
      } finally {
        setLoading(false);
      }
    },
    [appliedFilters, pageSize]
  );

  // Carga inicial: traer catálogo de zapatos y primer página de stock
  useEffect(() => {
    let isCancelled = false;

    async function loadInitial() {
      try {
        setLoading(true);
        const [resZapatos, resStock] = await Promise.all([
          api.get('/zapatos?limit=100'),
          api.get('/stock', { params: { page: 1, limit: 10 } }),
        ]);

        if (!isCancelled) {
          const zapatos = Array.isArray(resZapatos.data)
            ? resZapatos.data
            : resZapatos.data?.data || [];
          setZapatosList(zapatos);

          const stock = Array.isArray(resStock.data)
            ? resStock.data
            : resStock.data?.data || [];
          setStockList(stock);
          setServerTotalPages(resStock.data?.meta?.lastPage || null);
          setCurrentPage(1);
          setFetchError(null);
        }
      } catch (err) {
        if (!isCancelled) {
          console.error('Error al cargar datos iniciales de stock:', err);
          setFetchError('No se pudo conectar con el servidor para obtener los datos de stock.');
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

  // Manejador para inputs numéricos de la barra de búsqueda
  const handleInputChange = (e) => {
    const { name, value } = e.target;
    // Si se ingresó un valor negativo, actualizamos customValidity en español inmediatamente
    if (value !== '' && Number(value) < 0) {
      e.target.setCustomValidity('El valor debe ser mayor o igual a 0.');
    } else {
      e.target.setCustomValidity('');
    }
    setFormFilters((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  // Botón "Consultar": aplica los filtros y reinicia a la página 1
  const handleConsultar = (e) => {
    if (e) {
      e.preventDefault();
      // Validamos HTML5 del formulario para desplegar el cartelito nativo en español si hay errores
      if (e.target && !e.target.checkValidity()) {
        e.target.reportValidity();
        return;
      }
    }
    // Bloquear si hay valores negativos
    if (
      (formFilters.talle !== '' && Number(formFilters.talle) < 0) ||
      (formFilters.cantidad !== '' && Number(formFilters.cantidad) < 0)
    ) {
      return;
    }
    setAppliedFilters({ ...formFilters });
    fetchStock(formFilters, 1, pageSize);
  };

  // Botón "Limpiar Filtros": limpia todos los inputs y recarga el listado general
  const handleLimpiarFiltros = (e) => {
    const form = e?.target?.closest('form');
    if (form) {
      const inputs = form.querySelectorAll('input');
      inputs.forEach((input) => input.setCustomValidity(''));
    }
    const cleanFilters = {
      id_marca: '',
      marcaText: '',
      id_modelo: '',
      modeloText: '',
      talle: '',
      cantidad: '',
    };
    setFormFilters(cleanFilters);
    setAppliedFilters(cleanFilters);
    fetchStock(cleanFilters, 1, pageSize);
  };

  // Filtrado complementario en memoria para talle, cantidad y marca
  const filteredStock = useMemo(() => {
    return stockList.filter((item) => {
      // Filtrar por marca si el usuario seleccionó una marca pero no un modelo específico
      if (appliedFilters.id_marca && !appliedFilters.id_modelo) {
        const zapatoInfo = item.modelos_zapatos || (item.id_modelo && zapatosMap.get(Number(item.id_modelo)));
        const itemMarcaId = zapatoInfo?.id_marca || zapatoInfo?.marcas?.id_marca;
        if (itemMarcaId && Number(itemMarcaId) !== Number(appliedFilters.id_marca)) {
          return false;
        }
      }

      // Filtrar por talle si el usuario ingresó un valor
      if (
        appliedFilters.talle !== '' &&
        appliedFilters.talle !== undefined &&
        appliedFilters.talle !== null
      ) {
        const talleFiltro = Number(appliedFilters.talle);
        const itemTalle = Number(item.talle);
        if (!isNaN(talleFiltro) && !isNaN(itemTalle)) {
          if (talleFiltro !== itemTalle) return false;
        }
      }

      // Filtrar por cantidad / stock actual (ej. stock "0")
      if (
        appliedFilters.cantidad !== '' &&
        appliedFilters.cantidad !== undefined &&
        appliedFilters.cantidad !== null
      ) {
        const cantidadFiltro = Number(appliedFilters.cantidad);
        const itemStock = Number(item.stock_actual);
        if (!isNaN(cantidadFiltro) && !isNaN(itemStock)) {
          if (cantidadFiltro !== itemStock) return false;
        }
      }

      return true;
    });
  }, [stockList, appliedFilters, zapatosMap]);

  // Cálculo de páginas totales
  const totalItems = filteredStock.length;
  const effectiveTotalPages = serverTotalPages || Math.max(1, Math.ceil(totalItems / pageSize));

  // Elementos a renderizar en la página actual
  const paginatedItems = useMemo(() => {
    if (serverTotalPages) {
      return filteredStock;
    }
    const start = (currentPage - 1) * pageSize;
    return filteredStock.slice(start, start + pageSize);
  }, [filteredStock, currentPage, pageSize, serverTotalPages]);

  // Controles de cambio de página
  const handlePageChange = (newPage) => {
    if (newPage < 1 || newPage > effectiveTotalPages) return;
    setCurrentPage(newPage);
    fetchStock(appliedFilters, newPage, pageSize);
  };

  const handlePageSizeChange = (e) => {
    const newLimit = Number(e.target.value) || 10;
    setPageSize(newLimit);
    setCurrentPage(1);
    fetchStock(appliedFilters, 1, newLimit);
  };

  // ───────────────────────────────────────────────────────────────────────────
  // Acción por fila: Borrado Físico (Hard Delete) con Modal de Confirmación
  // DELETE /stock/{id}
  // ───────────────────────────────────────────────────────────────────────────
  const handlePromptDelete = (item) => {
    const zapatoInfo = zapatosMap.get(Number(item.id_modelo));
    const nombreModelo =
      zapatoInfo?.nombre_modelo ||
      item.modelos_zapatos?.nombre_modelo ||
      item.nombre_modelo ||
      `Modelo #${item.id_modelo}`;
    const talleFormatted = formatTalle(item.talle);

    setConfirmModal({
      title: `¿Eliminar talle ${talleFormatted} del modelo "${nombreModelo}"?`,
      iconType: 'warning',
      details: [
        'ESTO SOLO DEBE USARSE SI TE EQUIVOCASTE AL TIPEAR EL TALLE AL CREARLO.',
        'Si querés bajar el stock a 0, usá la pantalla de Movimientos.',
        'Si la fila ya tiene historial de ventas, el sistema rechazará el borrado.',
      ],
      confirmText: 'Sí, eliminar fila',
      confirmClass: 'bg-red-600 hover:bg-red-700',
      action: async () => {
        setConfirmModal(null);
        try {
          setIsActionLoading(true);
          await api.delete(`/stock/${item.id_inventario}`);
          showToast('Registro de stock eliminado exitosamente.', 'success');
          
          // Si era el único registro en la página y estamos más allá de la página 1, retroceder una página
          if (paginatedItems.length === 1 && currentPage > 1) {
            handlePageChange(currentPage - 1);
          } else {
            fetchStock(appliedFilters, currentPage, pageSize);
          }
        } catch (err) {
          console.error('Error al eliminar fila de stock:', err);
          const msg =
            err.response?.data?.message ||
            'No se pudo eliminar el registro de inventario. Verifique que no tenga movimientos asociados.';
          showToast(Array.isArray(msg) ? msg.join(', ') : msg, 'error');
        } finally {
          setIsActionLoading(false);
        }
      },
    });
  };

  // Formateador visual para números de talle (ej. 42 o 41.5)
  const formatTalle = (valor) => {
    const num = Number(valor);
    if (isNaN(num)) return valor;
    return num % 1 === 0 ? num.toString() : num.toFixed(1);
  };

  // ───────────────────────────────────────────────────────────────────────────
  // Modal para Registrar Talle Nuevo (react-hook-form)
  // ───────────────────────────────────────────────────────────────────────────
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [serverError, setServerError] = useState('');
  const [modalForm, setModalForm] = useState({
    id_marca: '',
    marcaText: '',
    id_modelo: '',
    modeloText: '',
  });

  // react-hook-form para el formulario del modal
  const {
    register,
    handleSubmit,
    reset,
    setError,
    clearErrors,
    formState: { errors, isSubmitting: isSubmittingModal },
  } = useForm({
    defaultValues: {
      talle: '',
    },
  });

  // Memo para parámetros de búsqueda de modelos en el modal según la marca elegida
  const modalModelParams = useMemo(() => {
    return modalForm.marcaText ? { marca: modalForm.marcaText } : null;
  }, [modalForm.marcaText]);

  const handleOpenCreateModal = () => {
    setServerError('');
    setModalForm({
      id_marca: '',
      marcaText: '',
      id_modelo: '',
      modeloText: '',
    });
    reset({
      talle: '',
    });
    clearErrors();
    setIsCreateModalOpen(true);
  };

  const handleCloseCreateModal = () => {
    if (isSubmittingModal) return;
    setIsCreateModalOpen(false);
    setServerError('');
    setModalForm({
      id_marca: '',
      marcaText: '',
      id_modelo: '',
      modeloText: '',
    });
    reset({
      talle: '',
    });
    clearErrors();
  };

  const onSubmitCreateStock = async (data) => {
    try {
      setServerError('');

      let hasError = false;
      if (!modalForm.id_marca) {
        setError('id_marca', { type: 'manual', message: 'Debés seleccionar una marca en el Paso 1.' });
        hasError = true;
      }
      if (!modalForm.id_modelo) {
        setError('id_modelo', { type: 'manual', message: 'Debés seleccionar un modelo en el Paso 2.' });
        hasError = true;
      }
      if (hasError) return;

      const payload = {
        id_modelo: Number(modalForm.id_modelo),
        talle: Number(data.talle),
      };

      await api.post('/stock', payload);

      showToast(`Talle ${payload.talle} registrado exitosamente con stock inicial 0.`, 'success');
      handleCloseCreateModal();

      // Recargar la tabla principal
      fetchStock(appliedFilters, currentPage, pageSize);
    } catch (err) {
      console.error('Error al registrar stock:', err);
      const status = err.response?.status;
      const responseMsg = err.response?.data?.message;

      // Requerimiento: Si la API devuelve error 409 o similar por duplicado ("Este zapato ya tiene este talle registrado"),
      // atajarlo con un mensaje rojo: "Este talle ya existe en el inventario para este modelo."
      if (
        status === 409 ||
        (typeof responseMsg === 'string' &&
          (responseMsg.toLowerCase().includes('ya tiene este talle') ||
           responseMsg.toLowerCase().includes('duplicad') ||
           responseMsg.toLowerCase().includes('unique')))
      ) {
        setServerError('Este talle ya existe en el inventario para este modelo.');
      } else if (
        status === 400 &&
        typeof responseMsg === 'string' &&
        responseMsg.toLowerCase().includes('inactivo')
      ) {
        setServerError('No se pueden registrar nuevos talles en un modelo inactivo.');
      } else {
        setServerError(
          Array.isArray(responseMsg)
            ? responseMsg.join(', ')
            : responseMsg || 'Ocurrió un error al registrar el talle.'
        );
      }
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
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">Consulta de Stock e Inventario</h1>
          <p className="text-sm text-gray-500 mt-1">
            Visualización general de existencias por modelo y talle
          </p>
        </div>

        {/* 1. Botón Primario Destacado: Registrar Talle (Independiente del buscador) */}
        <button
          type="button"
          onClick={handleOpenCreateModal}
          className="inline-flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 text-white font-medium px-4 py-2.5 rounded-lg shadow hover:shadow-md transition cursor-pointer shrink-0"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v16m8-8H4" />
          </svg>
          <span>Registrar Talle</span>
        </button>
      </div>

      {/* Banner Informativo sobre operaciones de stock */}
      <div className="mb-6 bg-blue-50 border border-blue-200 text-blue-800 px-4 py-2.5 rounded-lg text-xs flex items-center gap-2">
        <svg className="w-4 h-4 text-blue-600 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
        <span>
          Para ingresar o egresar mercadería en el inventario físico, utilizá la pantalla de <strong>Movimientos</strong>. Los nuevos talles registrados se inicializan con stock 0.
        </span>
      </div>

      {/* 1. Barra de Búsqueda Avanzada (Parte Superior) */}
      <div className="mb-6 bg-white p-5 rounded-xl border border-gray-200 shadow-xs">
        <div className="flex items-center gap-2 pb-3 mb-4 border-b border-gray-100 text-sm font-semibold text-gray-700">
          <svg className="w-4 h-4 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" />
          </svg>
          <span>Buscador</span>
        </div>

        <form onSubmit={handleConsultar} className="space-y-4">
          {/* Fila de Filtros: Marca, Modelo, Talle, Cantidad */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* 1. Filtro Previo Obligatorio: Marca (Paso inicial del Embudo) */}
            <div>
              <SearchableAutocompleteInput
                label="1. Marca (Paso inicial) *"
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
                    // Al seleccionar o cambiar de marca, se limpia el modelo dependiente
                    id_modelo: '',
                    modeloText: '',
                  }));
                }}
                onTextChange={(val) => {
                  setFormFilters((prev) => ({
                    ...prev,
                    marcaText: val,
                    ...(val === '' ? { id_marca: '', id_modelo: '', modeloText: '' } : {}),
                  }));
                }}
                placeholder="Escribí para buscar marca..."
                emptyMessage="No se encontraron marcas para"
                optionalLabel="-- Quitar filtro de marca --"
              />
            </div>

            {/* 2. Buscador de Modelo Dependiente (Filtro acotado a la Marca) */}
            <div>
              <SearchableAutocompleteInput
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
                  }));
                }}
                onTextChange={(val) => {
                  setFormFilters((prev) => ({
                    ...prev,
                    modeloText: val,
                    ...(val === '' ? { id_modelo: '' } : {}),
                  }));
                }}
                placeholder={
                  formFilters.marcaText
                    ? `Buscar modelo de ${formFilters.marcaText}...`
                    : 'Seleccioná primero una marca...'
                }
                emptyMessage="No se encontraron modelos para"
                optionalLabel="-- Todos los modelos de la marca --"
              />
            </div>

            {/* 3. Buscador por Talle */}
            <div>
              <label htmlFor="filter-talle" className="block text-xs font-semibold text-gray-700 mb-1">
                Talle específico
              </label>
              <input
                id="filter-talle"
                type="number"
                step="0.5"
                min="0"
                name="talle"
                value={formFilters.talle}
                onChange={handleInputChange}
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
                placeholder="Ej: 40 o 41.5"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm text-gray-800 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-200 focus:border-blue-600 transition"
              />
            </div>

            {/* 4. Buscador por Cantidad (Stock) */}
            <div>
              <label htmlFor="filter-cantidad" className="block text-xs font-semibold text-gray-700 mb-1">
                Cantidad en Stock
              </label>
              <input
                id="filter-cantidad"
                type="number"
                step="1"
                min="0"
                name="cantidad"
                value={formFilters.cantidad}
                onChange={handleInputChange}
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
                placeholder="Ej: 0 para agotados"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm text-gray-800 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-200 focus:border-blue-600 transition"
              />
            </div>
          </div>

          {/* Fila de Acciones: Información y Botones */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-3 border-t border-gray-100">
            <div className="text-xs text-gray-500 font-medium">
              Total encontrados: <span className="font-semibold text-gray-800">{totalItems}</span> registros
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleLimpiarFiltros}
                disabled={loading}
                className="inline-flex items-center justify-center gap-1.5 bg-white hover:bg-gray-100 text-gray-700 font-medium py-2 px-3.5 rounded-lg border border-gray-300 shadow-xs hover:shadow transition cursor-pointer text-sm disabled:opacity-50 disabled:cursor-not-allowed"
                title="Restablecer filtros"
              >
                <svg className="w-4 h-4 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                </svg>
                <span>Limpiar</span>
              </button>

              <button
                type="submit"
                disabled={loading}
                className="inline-flex items-center justify-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white font-medium py-2 px-5 rounded-lg shadow-xs hover:shadow transition cursor-pointer text-sm disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
                <span>Consultar</span>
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
            onClick={() => fetchStock(appliedFilters, currentPage, pageSize)}
            className="text-sm font-semibold underline hover:text-red-900 cursor-pointer ml-4"
          >
            Reintentar
          </button>
        </div>
      )}

      {/* 2. Tabla de Resultados (Grilla) y Paginación */}
      <div className="bg-white rounded-xl shadow-md border border-gray-200 overflow-hidden">
        <table className="w-full text-left border-collapse">
          <thead className="bg-gray-800">
            <tr>
              <th className="px-6 py-3.5 text-left text-xs font-semibold text-gray-100 uppercase tracking-wider">
                ID Modelo
              </th>
              <th className="px-6 py-3.5 text-left text-xs font-semibold text-gray-100 uppercase tracking-wider">
                Nombre
              </th>
              <th className="px-6 py-3.5 text-left text-xs font-semibold text-gray-100 uppercase tracking-wider">
                Talle
              </th>
              <th className="px-6 py-3.5 text-left text-xs font-semibold text-gray-100 uppercase tracking-wider">
                Stock Actual
              </th>
              <th className="px-6 py-3.5 text-right text-xs font-semibold text-gray-100 uppercase tracking-wider">
                Acciones
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {loading ? (
              <tr>
                <td colSpan="5" className="px-6 py-12 text-center text-gray-500 text-sm">
                  <div className="flex flex-col items-center justify-center gap-2">
                    <svg className="w-8 h-8 animate-spin text-blue-600" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z"></path>
                    </svg>
                    <span>Cargando inventario de stock...</span>
                  </div>
                </td>
              </tr>
            ) : paginatedItems.length === 0 ? (
              <tr>
                <td colSpan="5" className="px-6 py-12 text-center text-gray-500 text-sm">
                  <div className="flex flex-col items-center justify-center gap-2">
                    <svg className="w-10 h-10 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
                    </svg>
                    <span className="font-medium text-gray-600">No se encontraron registros de stock</span>
                    <span className="text-xs text-gray-400">
                      Probá ajustando los filtros de búsqueda por modelo, talle o cantidad.
                    </span>
                  </div>
                </td>
              </tr>
            ) : (
              paginatedItems.map((item) => {
                // Obtener datos del modelo a partir del mapa o de propiedades anidadas si vinieran
                const zapatoInfo = zapatosMap.get(Number(item.id_modelo));
                const nombreModelo =
                  zapatoInfo?.nombre_modelo ||
                  item.modelos_zapatos?.nombre_modelo ||
                  item.nombre_modelo ||
                  `Modelo #${item.id_modelo}`;
                const nombreMarca =
                  zapatoInfo?.marcas?.nombre_marca ||
                  item.modelos_zapatos?.marcas?.nombre_marca;

                const stockNum = Number(item.stock_actual);

                return (
                  <tr key={item.id_inventario} className="hover:bg-gray-50 transition-colors">
                    {/* Columna: ID Modelo */}
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      <span className="font-mono text-xs font-semibold px-2 py-1 bg-gray-100 text-gray-700 rounded border border-gray-200">
                        #{item.id_modelo}
                      </span>
                    </td>

                    {/* Columna: Nombre */}
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900 font-medium">
                      <div className="flex flex-col">
                        <span className="font-semibold text-gray-800">{nombreModelo}</span>
                        {nombreMarca && (
                          <span className="text-xs text-gray-400 font-normal">Marca: {nombreMarca}</span>
                        )}
                      </div>
                    </td>

                    {/* Columna: Talle */}
                    <td className="px-6 py-4 whitespace-nowrap text-sm">
                      <span className="inline-flex items-center px-2.5 py-1 rounded-md text-xs font-bold bg-blue-50 text-blue-700 border border-blue-200">
                        Talle {formatTalle(item.talle)}
                      </span>
                    </td>

                    {/* Columna: Stock Actual */}
                    <td className="px-6 py-4 whitespace-nowrap text-sm">
                      {stockNum <= 0 ? (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-red-100 text-red-800 border border-red-200">
                          <span className="w-1.5 h-1.5 rounded-full bg-red-600"></span>
                          0 unidades (Sin Stock)
                        </span>
                      ) : stockNum <= 3 ? (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-100 text-amber-800 border border-amber-200">
                          <span className="w-1.5 h-1.5 rounded-full bg-amber-600"></span>
                          {stockNum} {stockNum === 1 ? 'unidad' : 'unidades'} (Bajo Stock)
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 border border-emerald-200">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-600"></span>
                          {stockNum} unidades
                        </span>
                      )}
                    </td>

                    {/* Columna: Acciones (Borrado Físico por Error de Tipeo) */}
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-right">
                      <button
                        type="button"
                        onClick={() => handlePromptDelete(item)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 rounded-md transition cursor-pointer border border-red-200"
                        title="Eliminar fila por error de tipeo"
                      >
                        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                        </svg>
                        <span>Eliminar (Error de Tipeo)</span>
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>

        {/* 2. Controles de Paginación */}
        <div className="flex flex-col sm:flex-row items-center justify-between px-6 py-4 bg-gray-50 border-t border-gray-200 gap-3">
          {/* Límite por página y contador de registros */}
          <div className="flex items-center gap-3 text-xs text-gray-500">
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
            <span>registros por página</span>
            <span className="text-gray-400">|</span>
            <span>Total encontrados: <strong className="text-gray-700">{totalItems}</strong></span>
          </div>

          {/* Navegación Página Anterior / Siguiente */}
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

      {/* 2. MODAL DEDICADO: Registrar Talle de Zapato (React Hook Form) */}
      {isCreateModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
          onClick={handleCloseCreateModal}
        >
          <div
            className="bg-white rounded-xl shadow-2xl w-full max-w-lg overflow-hidden transform transition-all border border-gray-100"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="px-6 py-4 bg-gray-900 text-white flex justify-between items-center">
              <h2 className="text-lg font-semibold flex items-center gap-2">
                <svg className="w-5 h-5 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v16m8-8H4" />
                </svg>
                <span>Registrar Talle de Zapato</span>
              </h2>
              <button
                type="button"
                onClick={handleCloseCreateModal}
                disabled={isSubmittingModal}
                className="text-gray-400 hover:text-white text-2xl leading-none font-bold cursor-pointer"
                aria-label="Cerrar modal"
              >
                &times;
              </button>
            </div>

            {/* Modal Form */}
            <form onSubmit={handleSubmit(onSubmitCreateStock)} className="p-6">
              {serverError && (
                <div className="mb-4 p-3 bg-red-50 border-l-4 border-red-500 text-red-700 text-sm rounded flex items-start gap-2">
                  <svg className="w-5 h-5 text-red-500 shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <span>{serverError}</span>
                </div>
              )}

              {/* Paso 1: Filtro de Marca (Typeahead, 3 sugerencias) */}
              <div className="mb-4">
                <SearchableAutocompleteInput
                  label="Paso 1: Seleccionar Marca"
                  required
                  endpoint="/marcas"
                  idField="id_marca"
                  nameField="nombre_marca"
                  idValue={modalForm.id_marca}
                  textValue={modalForm.marcaText}
                  onSelect={({ id, name }) => {
                    setModalForm((prev) => ({
                      ...prev,
                      id_marca: id,
                      marcaText: name,
                      id_modelo: '',
                      modeloText: '',
                    }));
                    clearErrors(['id_marca', 'id_modelo']);
                    setServerError('');
                  }}
                  onTextChange={(val) => {
                    setModalForm((prev) => ({
                      ...prev,
                      marcaText: val,
                      ...(val === '' ? { id_marca: '', id_modelo: '', modeloText: '' } : {}),
                    }));
                    if (val === '') {
                      clearErrors(['id_marca', 'id_modelo']);
                    }
                  }}
                  placeholder="Buscar marca (ej: Nike, Adidas)..."
                  emptyMessage="No se encontraron marcas para"
                  error={errors.id_marca?.message}
                  maxSuggestions={3}
                />
              </div>

              {/* Paso 2: Modelo acotado a la Marca (Typeahead, 3 sugerencias) */}
              <div className="mb-4">
                <SearchableAutocompleteInput
                  label="Paso 2: Seleccionar Modelo"
                  required
                  endpoint="/zapatos"
                  queryParams={modalModelParams}
                  idField="id_modelo"
                  nameField="nombre_modelo"
                  idValue={modalForm.id_modelo}
                  textValue={modalForm.modeloText}
                  disabled={!modalForm.id_marca && !modalForm.marcaText}
                  disabledPlaceholder="Seleccioná primero una marca en el Paso 1..."
                  onSelect={({ id, name }) => {
                    setModalForm((prev) => ({
                      ...prev,
                      id_modelo: id,
                      modeloText: name,
                    }));
                    clearErrors('id_modelo');
                    setServerError('');
                  }}
                  onTextChange={(val) => {
                    setModalForm((prev) => ({
                      ...prev,
                      modeloText: val,
                      ...(val === '' ? { id_modelo: '' } : {}),
                    }));
                  }}
                  placeholder={
                    modalForm.marcaText
                      ? `Buscar modelo de ${modalForm.marcaText}...`
                      : 'Seleccioná primero una marca en el Paso 1...'
                  }
                  emptyMessage="No se encontraron modelos para"
                  error={errors.id_modelo?.message}
                  maxSuggestions={3}
                />
              </div>

              {/* Paso 3: El Talle */}
              <div className="mb-4">
                <label htmlFor="modal_talle" className="block text-xs font-semibold text-gray-700 mb-1">
                  Paso 3: Talle Físico <span className="text-red-500">*</span>
                </label>
                <input
                  id="modal_talle"
                  type="number"
                  step="0.5"
                  min="0.5"
                  placeholder="Ej: 40 o 41.5"
                  disabled={isSubmittingModal}
                  {...register('talle', {
                    required: 'El talle es obligatorio.',
                    validate: (val) => {
                      const num = Number(val);
                      if (isNaN(num) || num <= 0) return 'El talle debe ser un número mayor a 0.';
                      return true;
                    },
                  })}
                  onInvalid={(e) => {
                    if (e.target.validity.rangeUnderflow || e.target.validity.valueMissing) {
                      e.target.setCustomValidity('El talle debe ser un número mayor a 0.');
                    } else if (e.target.validity.badInput) {
                      e.target.setCustomValidity('Ingresá un número válido.');
                    } else {
                      e.target.setCustomValidity('');
                    }
                  }}
                  onInput={(e) => {
                    e.target.setCustomValidity('');
                    clearErrors('talle');
                    setServerError('');
                  }}
                  className={`w-full px-3.5 py-2.5 border rounded-lg text-sm text-gray-800 placeholder-gray-400 focus:outline-none focus:ring-2 transition ${
                    errors.talle
                      ? 'border-red-500 focus:ring-red-200'
                      : 'border-gray-300 focus:ring-blue-200 focus:border-blue-600'
                  }`}
                />
                {errors.talle && (
                  <p className="text-xs text-red-600 mt-1 font-medium">{errors.talle.message}</p>
                )}
              </div>

              {/* Regla de Negocio (Stock bloqueado): Mensaje informativo */}
              <div className="mb-6 p-3 bg-blue-50 border border-blue-200 rounded-lg text-xs text-blue-800 flex items-start gap-2">
                <svg className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <span>
                  <strong>Regla de negocio:</strong> El talle se registrará con <strong>stock inicial 0</strong>. El ingreso de cajas o unidades físicas se gestionará posteriormente desde la pantalla de <strong>Movimientos</strong>.
                </span>
              </div>

              {/* Botones de Guardar y Cancelar */}
              <div className="flex justify-end gap-3 pt-4 border-t border-gray-100">
                <button
                  type="button"
                  onClick={handleCloseCreateModal}
                  disabled={isSubmittingModal}
                  className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg transition cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingModal}
                  className="px-5 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow transition flex items-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {isSubmittingModal ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                      <span>Guardando...</span>
                    </>
                  ) : (
                    <span>Guardar</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal de Confirmación Personalizado */}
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