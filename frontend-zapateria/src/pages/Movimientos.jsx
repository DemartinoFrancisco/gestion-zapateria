import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import api from '../api/axiosConfig';
import SearchableAutocompleteInput from '../components/SearchableAutocompleteInput';
import Pagination from '../components/Pagination';
import TotalIndicator from '../components/TotalIndicator';
import Toast from '../components/Toast';
import { useToast } from '../hooks/useToast';
import { formatTalle } from '../utils/formatters';

// ─────────────────────────────────────────────────────────────────────────────
// Formateadores auxiliares
// ─────────────────────────────────────────────────────────────────────────────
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

const INITIAL_FILTERS = {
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

const INITIAL_MODAL_FORM = {
  id_marca: '',
  marcaText: '',
  id_categoria: '',
  categoriaText: '',
  id_modelo: '',
  modeloText: '',
  id_inventario: '',
  tipo: 'INGRESO',
  cantidad: 1,
  observacion: '',
  selectedMarcaInactiva: false,
  selectedCategoriaInactiva: false,
  selectedModeloInactivo: false,
};

const ACTIVE_PARENT_PARAMS = { activa: true };

// ─────────────────────────────────────────────────────────────────────────────
// Pantalla Principal: Movimientos (Historial Inmutable de Auditoría)
// ─────────────────────────────────────────────────────────────────────────────
export default function Movimientos() {
  // Talles disponibles para el modelo seleccionado en el filtro de búsqueda
  const [filterTalles, setFilterTalles] = useState([]);
  const [loadingFilterTalles, setLoadingFilterTalles] = useState(false);

  // Estado del listado paginado de movimientos desde el servidor
  const [movimientosList, setMovimientosList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState(null);
  const [filterError, setFilterError] = useState('');
  const [totalGlobal, setTotalGlobal] = useState(null);
  const [totalItems, setTotalItems] = useState(0);

  // Paginación
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [totalPages, setTotalPages] = useState(1);

  const { toast, showToast, closeToast } = useToast();

  // Protección frente a respuestas fuera de orden (race condition)
  const requestSeqRef = useRef(0);
  const modalTallesSeqRef = useRef(0);
  const modalMouseDownInsideRef = useRef(false);

  // Estados de Filtros de Búsqueda
  const [formFilters, setFormFilters] = useState(INITIAL_FILTERS);
  const [appliedFilters, setAppliedFilters] = useState(INITIAL_FILTERS);

  // Condición de desbloqueo del Embudo (Paso 1: Requiere Marca, Categoría o ambas)
  const isFunnelUnlocked = Boolean(
    formFilters.id_marca ||
      formFilters.marcaText ||
      formFilters.id_categoria ||
      formFilters.categoriaText,
  );

  // Parámetros dinámicos para acotar sugerencias del modelo en Paso 2
  const modeloQueryParams = useMemo(() => {
    const params = {};
    if (formFilters.id_marca) {
      params.id_marca = formFilters.id_marca;
    } else if (formFilters.marcaText) {
      params.marca = formFilters.marcaText;
    }
    if (formFilters.id_categoria) {
      params.id_categoria = formFilters.id_categoria;
    } else if (formFilters.categoriaText) {
      params.categoria = formFilters.categoriaText;
    }
    return params;
  }, [
    formFilters.id_marca,
    formFilters.marcaText,
    formFilters.id_categoria,
    formFilters.categoriaText,
  ]);

  // ───────────────────────────────────────────────────────────────────────────
  // Estado del Modal "Registrar Movimiento"
  // ───────────────────────────────────────────────────────────────────────────
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalForm, setModalForm] = useState(INITIAL_MODAL_FORM);
  const [modalTalles, setModalTalles] = useState([]);
  const [loadingModalTalles, setLoadingModalTalles] = useState(false);
  const [modalSubmitting, setModalSubmitting] = useState(false);
  const [modalError, setModalError] = useState('');
  const [modalErrors, setModalErrors] = useState({});

  const isModalFunnelUnlocked = Boolean(
    modalForm.id_marca ||
      modalForm.marcaText ||
      modalForm.id_categoria ||
      modalForm.categoriaText,
  );

  const modalModelParams = useMemo(() => {
    const params = modalForm.tipo === 'INGRESO' ? { activo: true } : {};
    if (modalForm.id_marca) {
      params.id_marca = modalForm.id_marca;
    } else if (modalForm.marcaText) {
      params.marca = modalForm.marcaText;
    }
    if (modalForm.id_categoria) {
      params.id_categoria = modalForm.id_categoria;
    } else if (modalForm.categoriaText) {
      params.categoria = modalForm.categoriaText;
    }
    return params;
  }, [
    modalForm.tipo,
    modalForm.id_marca,
    modalForm.marcaText,
    modalForm.id_categoria,
    modalForm.categoriaText,
  ]);

  // ───────────────────────────────────────────────────────────────────────────
  // Consulta Unificada de Movimientos en Servidor (GET /movimientos paginado)
  // ───────────────────────────────────────────────────────────────────────────
  const fetchMovimientos = useCallback(
    async (filtersToUse = appliedFilters, pageToFetch = 1, limitToUse = pageSize) => {
      const activeFilters = filtersToUse || INITIAL_FILTERS;
      const activePage = Number(pageToFetch || 1);
      const activeLimit = Number(limitToUse || pageSize || 10);
      const seq = ++requestSeqRef.current;

      try {
        setLoading(true);
        setFetchError(null);

        const params = {
          page: activePage,
          limit: activeLimit,
        };

        if (activeFilters.id_inventario) {
          params.id_inventario = Number(activeFilters.id_inventario);
        }

        if (activeFilters.id_modelo) {
          params.id_modelo = Number(activeFilters.id_modelo);
        } else if (activeFilters.modeloText && activeFilters.modeloText.trim() !== '') {
          params.search = activeFilters.modeloText.trim();
        }

        if (activeFilters.id_marca) {
          params.id_marca = Number(activeFilters.id_marca);
        } else if (activeFilters.marcaText && activeFilters.marcaText.trim() !== '') {
          params.marca = activeFilters.marcaText.trim();
        }

        if (activeFilters.id_categoria) {
          params.id_categoria = Number(activeFilters.id_categoria);
        } else if (activeFilters.categoriaText && activeFilters.categoriaText.trim() !== '') {
          params.categoria = activeFilters.categoriaText.trim();
        }

        if (activeFilters.fechaDesde) {
          params.fechaDesde = activeFilters.fechaDesde;
        }
        if (activeFilters.fechaHasta) {
          params.fechaHasta = activeFilters.fechaHasta;
        }
        if (activeFilters.tipo) {
          params.tipo = activeFilters.tipo;
        }

        const response = await api.get('/movimientos', { params });
        if (seq !== requestSeqRef.current) return;

        const rawData = Array.isArray(response.data) ? response.data : response.data?.data || [];
        const total = response.data?.meta?.total ?? rawData.length;
        const lastPage = response.data?.meta?.lastPage || Math.max(1, Math.ceil(total / activeLimit));

        setMovimientosList(rawData);
        setTotalItems(total);
        setTotalPages(lastPage);
        setCurrentPage(activePage);

        const hasQueryFilters = Boolean(
          params.id_inventario ||
            params.id_modelo ||
            params.search ||
            params.id_marca ||
            params.marca ||
            params.id_categoria ||
            params.categoria ||
            params.fechaDesde ||
            params.fechaHasta ||
            params.tipo,
        );
        if (!hasQueryFilters) {
          setTotalGlobal(total);
        }
      } catch (err) {
        if (seq !== requestSeqRef.current) return;
        console.error('Error al consultar movimientos:', err);
        const msg =
          err.response?.data?.message ||
          'No se pudo conectar con el servidor para obtener los movimientos.';
        setFetchError(Array.isArray(msg) ? msg.join(', ') : msg);
        setMovimientosList([]);
      } finally {
        if (seq === requestSeqRef.current) {
          setLoading(false);
        }
      }
    },
    [appliedFilters, pageSize],
  );

  // Carga inicial única: primera página de movimientos
  useEffect(() => {
    fetchMovimientos(INITIAL_FILTERS, 1, 10);
    return () => {
      requestSeqRef.current += 1;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Cuando se selecciona un modelo en el filtro, cargamos sus talles; si se limpia, vaciamos talles
  useEffect(() => {
    let isCancelled = false;

    if (!formFilters.id_modelo) {
      setFilterTalles([]);
      setLoadingFilterTalles(false);
      return undefined;
    }

    async function loadTallesForFilter() {
      try {
        setLoadingFilterTalles(true);
        const res = await api.get(`/stock/modelo/${formFilters.id_modelo}`);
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
  }, [formFilters.id_modelo]);

  const hasMovimientosFilters = Boolean(
    appliedFilters.id_marca ||
      appliedFilters.marcaText?.trim() ||
      appliedFilters.id_categoria ||
      appliedFilters.categoriaText?.trim() ||
      appliedFilters.id_modelo ||
      appliedFilters.modeloText?.trim() ||
      appliedFilters.id_inventario ||
      appliedFilters.fechaDesde ||
      appliedFilters.fechaHasta ||
      appliedFilters.tipo,
  );

  const handlePageChange = (newPage) => {
    if (newPage < 1 || newPage > totalPages) return;
    setCurrentPage(newPage);
    fetchMovimientos(appliedFilters, newPage, pageSize);
  };

  const handlePageSizeChange = (newLimitOrEvent) => {
    const newLimit =
      typeof newLimitOrEvent === 'number'
        ? newLimitOrEvent
        : Number(newLimitOrEvent?.target?.value) || 10;
    setPageSize(newLimit);
    setCurrentPage(1);
    fetchMovimientos(appliedFilters, 1, newLimit);
  };

  // Manejadores de los Filtros de la Barra de Búsqueda
  const handleConsultar = (e) => {
    if (e) e.preventDefault();
    setFilterError('');

    if (
      formFilters.fechaDesde &&
      formFilters.fechaHasta &&
      formFilters.fechaDesde > formFilters.fechaHasta
    ) {
      setFilterError('La fecha "desde" no puede ser posterior a la fecha "hasta".');
      return;
    }

    setAppliedFilters({ ...formFilters });
    fetchMovimientos(formFilters, 1, pageSize);
  };

  const handleLimpiarFiltros = () => {
    setFilterError('');
    setFilterTalles([]);
    setFormFilters(INITIAL_FILTERS);
    setAppliedFilters(INITIAL_FILTERS);
    fetchMovimientos(INITIAL_FILTERS, 1, pageSize);
  };

  // ───────────────────────────────────────────────────────────────────────────
  // Lógica del Modal: Registrar Movimiento
  // ───────────────────────────────────────────────────────────────────────────
  const handleOpenModal = () => {
    setModalForm(INITIAL_MODAL_FORM);
    setModalTalles([]);
    setModalError('');
    setModalErrors({});
    setIsModalOpen(true);
  };

  const handleCloseModal = useCallback(() => {
    if (!modalSubmitting) {
      setIsModalOpen(false);
      setModalError('');
      setModalErrors({});
    }
  }, [modalSubmitting]);

  // Accesibilidad del modal: bloqueo de scroll y cierre con Escape
  useEffect(() => {
    if (!isModalOpen) return undefined;
    modalMouseDownInsideRef.current = false;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && !modalSubmitting) {
        handleCloseModal();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isModalOpen, modalSubmitting, handleCloseModal]);

  const handleChangeModalTipo = (nuevoTipo) => {
    setModalError('');
    if (nuevoTipo === 'SALIDA') {
      setModalForm((prev) => ({ ...prev, tipo: 'SALIDA' }));
      return;
    }

    const limpiarMarca = modalForm.selectedMarcaInactiva;
    const limpiarCategoria = modalForm.selectedCategoriaInactiva;
    const limpiarModelo =
      limpiarMarca || limpiarCategoria || modalForm.selectedModeloInactivo;

    if (limpiarModelo) {
      setModalTalles([]);
    }

    setModalForm((prev) => ({
      ...prev,
      tipo: 'INGRESO',
      ...(limpiarMarca
        ? { id_marca: '', marcaText: '', selectedMarcaInactiva: false }
        : {}),
      ...(limpiarCategoria
        ? { id_categoria: '', categoriaText: '', selectedCategoriaInactiva: false }
        : {}),
      ...(limpiarModelo
        ? { id_modelo: '', modeloText: '', id_inventario: '', selectedModeloInactivo: false }
        : {}),
    }));
  };

  const handleModalSelectMarca = (opt) => {
    const marcaId = opt?.id || '';
    const marcaNombre = opt?.name || '';
    const esInactiva = opt?.item?.activa === false;
    setModalForm((prev) => ({
      ...prev,
      id_marca: marcaId,
      marcaText: marcaNombre,
      selectedMarcaInactiva: esInactiva,
      id_modelo: '',
      modeloText: '',
      selectedModeloInactivo: false,
      id_inventario: '',
    }));
    setModalTalles([]);
    setModalError('');
  };

  const handleModalMarcaTextChange = (val) => {
    setModalForm((prev) => ({
      ...prev,
      marcaText: val,
      ...(val === ''
        ? {
            id_marca: '',
            selectedMarcaInactiva: false,
            id_modelo: '',
            modeloText: '',
            selectedModeloInactivo: false,
            id_inventario: '',
          }
        : {}),
    }));
    if (val === '') {
      setModalTalles([]);
    }
  };

  const handleModalSelectCategoria = (opt) => {
    const catId = opt?.id || '';
    const catNombre = opt?.name || '';
    const esInactiva = opt?.item?.activa === false;
    setModalForm((prev) => ({
      ...prev,
      id_categoria: catId,
      categoriaText: catNombre,
      selectedCategoriaInactiva: esInactiva,
      id_modelo: '',
      modeloText: '',
      selectedModeloInactivo: false,
      id_inventario: '',
    }));
    setModalTalles([]);
    setModalError('');
  };

  const handleModalCategoriaTextChange = (val) => {
    setModalForm((prev) => ({
      ...prev,
      categoriaText: val,
      ...(val === ''
        ? {
            id_categoria: '',
            selectedCategoriaInactiva: false,
            id_modelo: '',
            modeloText: '',
            selectedModeloInactivo: false,
            id_inventario: '',
          }
        : {}),
    }));
    if (val === '') {
      setModalTalles([]);
    }
  };

  const handleModalSelectModelo = async (opt) => {
    const modeloId = opt?.id || '';
    const modeloNombre = opt?.name || '';
    const item = opt?.item;
    const esInactivo = Boolean(
      item &&
        (item.activo === false ||
          item.marca_activa === false ||
          item.categoria_activa === false),
    );
    const seq = ++modalTallesSeqRef.current;

    setModalForm((prev) => ({
      ...prev,
      id_modelo: modeloId,
      modeloText: modeloNombre,
      selectedModeloInactivo: esInactivo,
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
      if (seq !== modalTallesSeqRef.current) return;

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
      if (seq !== modalTallesSeqRef.current) return;
      console.error('Error al cargar talles para el modal:', err);
      setModalError('No se pudieron cargar los talles del modelo seleccionado.');
      setModalTalles([]);
    } finally {
      if (seq === modalTallesSeqRef.current) {
        setLoadingModalTalles(false);
      }
    }
  };

  const selectedModalTalle = useMemo(() => {
    if (!modalForm.id_inventario) return null;
    return (
      modalTalles.find((t) => String(t.id_inventario) === String(modalForm.id_inventario)) || null
    );
  }, [modalTalles, modalForm.id_inventario]);

  const isSalidaExcedida = useMemo(() => {
    if (modalForm.tipo !== 'SALIDA' || !selectedModalTalle) return false;
    return Number(modalForm.cantidad) > Number(selectedModalTalle.stock_actual);
  }, [modalForm.tipo, modalForm.cantidad, selectedModalTalle]);

  // Envío del formulario del Modal: POST /movimientos
  const handleSubmitMovimiento = async (e) => {
    e.preventDefault();
    setModalError('');
    const newErrors = {};
    let missingRequired = false;

    if (!isModalFunnelUnlocked || !modalForm.id_modelo) {
      missingRequired = true;
      if (modalForm.modeloText && modalForm.modeloText.trim() !== '') {
        newErrors.id_modelo = {
          type: 'validate',
          message: 'Debés seleccionar un modelo válido de la lista.',
        };
      }
    }

    if (!modalForm.id_inventario) {
      missingRequired = true;
    }

    if (!modalForm.cantidad || String(modalForm.cantidad).trim() === '') {
      missingRequired = true;
    } else {
      const cantNum = Number(modalForm.cantidad);
      if (isNaN(cantNum)) {
        newErrors.cantidad = { type: 'validate', message: 'Ingresá un número válido.' };
      } else if (cantNum < 0) {
        newErrors.cantidad = { type: 'validate', message: 'No se permiten números negativos.' };
      } else if (cantNum === 0) {
        newErrors.cantidad = { type: 'validate', message: 'La cantidad debe ser mayor a 0.' };
      } else if (!Number.isInteger(cantNum)) {
        newErrors.cantidad = { type: 'validate', message: 'La cantidad debe ser un número entero.' };
      } else if (
        modalForm.tipo === 'SALIDA' &&
        selectedModalTalle &&
        cantNum > selectedModalTalle.stock_actual
      ) {
        newErrors.cantidad = {
          type: 'validate',
          message: `Supera el stock disponible (${selectedModalTalle.stock_actual} un.).`,
        };
      }
    }

    if (modalForm.observacion && modalForm.observacion.length > 50) {
      newErrors.observacion = {
        type: 'validate',
        message: 'La observación no puede superar los 50 caracteres.',
      };
    }

    if (missingRequired || Object.keys(newErrors).length > 0) {
      setModalError('Faltan completar campos obligatorios');
      setModalErrors(newErrors);
      return;
    }

    setModalErrors({});
    const cantNum = Number(modalForm.cantidad);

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
        'success',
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
      {/* Toast Flotante Compartido */}
      <Toast toast={toast} onClose={closeToast} />

      {/* Cabecera Principal */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold text-gray-800">Historial de Movimientos</h1>
          </div>
        </div>

        {/* Botón Principal: Registrar Movimiento */}
        <button
          type="button"
          onClick={handleOpenModal}
          className="inline-flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 text-white font-medium px-4 py-2.5 rounded-lg shadow hover:shadow-md transition cursor-pointer"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v16m8-8H4" />
          </svg>
          <span>Registrar Movimiento</span>
        </button>
      </div>

      {/* 1. Barra de Búsqueda Avanzada */}
      <div className="mb-6 bg-white p-5 rounded-xl border border-gray-200 shadow-xs">
        <div className="flex items-center justify-between pb-3 mb-4 border-b border-gray-100">
          <div className="flex items-center gap-2 text-sm font-semibold text-gray-700">
            <svg className="w-4 h-4 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2"
                d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z"
              />
            </svg>
            <span>Buscador</span>
          </div>
        </div>

        <form onSubmit={handleConsultar} className="space-y-4">
          {filterError && (
            <div
              role="alert"
              className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-lg flex items-center gap-2"
            >
              <svg className="w-4 h-4 text-red-500 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
              <span>{filterError}</span>
            </div>
          )}

          {/* Fila 1: Filtro en Embudo (Paso 1: Marca y Categoría -> Paso 2: Modelo -> Paso 3: Talle) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* 1. Marca */}
            <SearchableAutocompleteInput
              size="sm"
              label="Marca"
              endpoint="/marcas"
              idField="id_marca"
              nameField="nombre_marca"
              idValue={formFilters.id_marca}
              textValue={formFilters.marcaText}
              onSelect={({ id, name }) => {
                setFilterError('');
                setFormFilters((prev) => ({
                  ...prev,
                  id_marca: id,
                  marcaText: name,
                  id_modelo: '',
                  modeloText: '',
                  id_inventario: '',
                }));
                setFilterTalles([]);
              }}
              onTextChange={(val) => {
                setFilterError('');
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

            {/* 2. Categoría */}
            <SearchableAutocompleteInput
              size="sm"
              label="Categoría"
              endpoint="/categorias"
              idField="id_categoria"
              nameField="nombre_categoria"
              idValue={formFilters.id_categoria}
              textValue={formFilters.categoriaText}
              onSelect={({ id, name }) => {
                setFilterError('');
                setFormFilters((prev) => ({
                  ...prev,
                  id_categoria: id,
                  categoriaText: name,
                  id_modelo: '',
                  modeloText: '',
                  id_inventario: '',
                }));
                setFilterTalles([]);
              }}
              onTextChange={(val) => {
                setFilterError('');
                setFormFilters((prev) => ({
                  ...prev,
                  categoriaText: val,
                  ...(val === '' ? { id_categoria: '', id_modelo: '', modeloText: '', id_inventario: '' } : {}),
                }));
                if (!val) setFilterTalles([]);
              }}
              placeholder="Ej: Running, Casual..."
              emptyMessage="No se encontraron categorías para"
              optionalLabel="-- Todas las categorías --"
            />

            {/* 3. Modelo */}
            <SearchableAutocompleteInput
              size="sm"
              label="Modelo de zapato"
              endpoint="/zapatos"
              queryParams={modeloQueryParams}
              idField="id_modelo"
              nameField="nombre_modelo"
              idValue={formFilters.id_modelo}
              textValue={formFilters.modeloText}
              disabled={!isFunnelUnlocked}
              disabledPlaceholder="Elegí primero una marca o categoría..."
              formatOptionLabel={(item) =>
                item.marcas?.nombre_marca
                  ? `${item.nombre_modelo} - ${item.marcas.nombre_marca}`
                  : item.nombre_modelo
              }
              onSelect={({ id, name }) => {
                setFilterError('');
                setFormFilters((prev) => ({
                  ...prev,
                  id_modelo: id,
                  modeloText: name,
                  id_inventario: '',
                }));
                if (!id) setFilterTalles([]);
              }}
              onTextChange={(val) => {
                setFilterError('');
                setFormFilters((prev) => ({
                  ...prev,
                  modeloText: val,
                  ...(val === '' ? { id_modelo: '', id_inventario: '' } : {}),
                }));
                if (!val) setFilterTalles([]);
              }}
              placeholder={
                isFunnelUnlocked
                  ? 'Buscar modelo por nombre...'
                  : 'Seleccioná primero una marca o categoría...'
              }
              emptyMessage="No se encontraron modelos para"
              optionalLabel="-- Todos los modelos filtrados --"
            />

            {/* Selector: Talle específico del modelo */}
            <div>
              <label htmlFor="filter-inventario" className="block text-xs font-semibold text-gray-700 mb-1">
                Talle específico
              </label>
              {!formFilters.id_modelo ? (
                <div className="relative">
                  <input
                    id="filter-inventario"
                    type="text"
                    disabled
                    readOnly
                    placeholder="Elegí un modelo primero"
                    className="w-full pl-3 pr-10 py-2 border border-gray-200 bg-gray-100 rounded-lg text-sm text-gray-400 placeholder-gray-400 cursor-not-allowed italic focus:outline-none"
                  />
                  <div className="absolute inset-y-0 right-0 pr-2.5 flex items-center pointer-events-none text-gray-300">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
                    </svg>
                  </div>
                </div>
              ) : (
                <div className="relative">
                  <select
                    id="filter-inventario"
                    name="id_inventario"
                    value={formFilters.id_inventario}
                    onChange={(e) => {
                      setFilterError('');
                      setFormFilters((prev) => ({ ...prev, id_inventario: e.target.value }));
                    }}
                    disabled={loadingFilterTalles}
                    className={`w-full pl-3 pr-10 py-2 border rounded-lg text-sm transition appearance-none focus:outline-none focus:ring-2 focus:ring-blue-200 focus:border-blue-600 ${
                      loadingFilterTalles
                        ? 'border-gray-200 bg-gray-100 text-gray-400 cursor-not-allowed italic'
                        : 'border-gray-300 bg-white text-gray-800 cursor-pointer'
                    }`}
                  >
                    <option value="">
                      {loadingFilterTalles ? 'Cargando talles...' : 'Todos los talles'}
                    </option>
                    {filterTalles.map((t) => (
                      <option key={t.id_inventario} value={t.id_inventario}>
                        Talle {formatTalle(t.talle)} (Stock actual: {t.stock_actual})
                      </option>
                    ))}
                  </select>
                  <div className="absolute inset-y-0 right-0 pr-2.5 flex items-center pointer-events-none text-gray-400">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
                    </svg>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Fila 2: Filtros por Fechas y Tipo de Movimiento */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-3 border-t border-gray-100">
            <div>
              <label htmlFor="filter-fecha-desde" className="block text-xs font-semibold text-gray-700 mb-1">
                Fecha desde
              </label>
              <input
                id="filter-fecha-desde"
                type="date"
                name="fechaDesde"
                value={formFilters.fechaDesde}
                onChange={(e) => {
                  setFilterError('');
                  setFormFilters((prev) => ({ ...prev, fechaDesde: e.target.value }));
                }}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm text-gray-800 bg-white focus:outline-none focus:ring-2 focus:ring-blue-200 focus:border-blue-600 transition"
              />
            </div>

            <div>
              <label htmlFor="filter-fecha-hasta" className="block text-xs font-semibold text-gray-700 mb-1">
                Fecha hasta
              </label>
              <input
                id="filter-fecha-hasta"
                type="date"
                name="fechaHasta"
                value={formFilters.fechaHasta}
                onChange={(e) => {
                  setFilterError('');
                  setFormFilters((prev) => ({ ...prev, fechaHasta: e.target.value }));
                }}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm text-gray-800 bg-white focus:outline-none focus:ring-2 focus:ring-blue-200 focus:border-blue-600 transition"
              />
            </div>

            <div>
              <label htmlFor="filter-tipo" className="block text-xs font-semibold text-gray-700 mb-1">
                Tipo de movimiento
              </label>
              <select
                id="filter-tipo"
                name="tipo"
                value={formFilters.tipo}
                onChange={(e) => {
                  setFilterError('');
                  setFormFilters((prev) => ({ ...prev, tipo: e.target.value }));
                }}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm text-gray-800 bg-white focus:outline-none focus:ring-2 focus:ring-blue-200 focus:border-blue-600 transition"
              >
                <option value="">Todos (Ingresos y Egresos)</option>
                <option value="INGRESO">Solo Ingresos (+)</option>
                <option value="SALIDA">Solo Egresos (-)</option>
              </select>
            </div>
          </div>

          {/* Fila 3 / Pie de Filtros: Total Inteligente y Botones de Acción */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-3 border-t border-gray-100">
            <TotalIndicator
              total={totalItems}
              totalGlobal={totalGlobal ?? totalItems}
              hasFilters={hasMovimientosFilters}
              singular="movimiento"
              plural="movimientos"
              gender="m"
            />

            <div className="flex items-center justify-end gap-2">
              <button
                type="submit"
                disabled={loading}
                className="inline-flex items-center justify-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white font-medium py-2 px-4 rounded-lg shadow-xs hover:shadow transition cursor-pointer text-sm whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="2"
                    d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                  />
                </svg>
                <span>Buscar</span>
              </button>

              <button
                type="button"
                onClick={handleLimpiarFiltros}
                disabled={loading}
                className="inline-flex items-center justify-center gap-1.5 bg-white hover:bg-gray-100 text-gray-700 font-medium py-2 px-3.5 rounded-lg border border-gray-300 shadow-xs hover:shadow transition cursor-pointer text-sm whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed"
                title="Restablecer filtros"
              >
                <svg className="w-4 h-4 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="2"
                    d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
                  />
                </svg>
                <span>Limpiar filtros</span>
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

      {/* 2. Tabla del Historial (Lectura e Inmutable) */}
      <div className="bg-white rounded-xl shadow-md border border-gray-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-center border-collapse">
            <thead className="bg-gray-800">
              <tr>
                <th className="px-6 py-3.5 text-center text-xs font-semibold text-gray-100 uppercase tracking-wider">
                  ID Movimiento
                </th>
                <th className="px-6 py-3.5 text-center text-xs font-semibold text-gray-100 uppercase tracking-wider">
                  Modelo
                </th>
                <th className="px-6 py-3.5 text-center text-xs font-semibold text-gray-100 uppercase tracking-wider">
                  Talle
                </th>
                <th className="px-6 py-3.5 text-center text-xs font-semibold text-gray-100 uppercase tracking-wider">
                  Tipo
                </th>
                <th className="px-6 py-3.5 text-center text-xs font-semibold text-gray-100 uppercase tracking-wider">
                  Cantidad
                </th>
                <th className="px-6 py-3.5 text-center text-xs font-semibold text-gray-100 uppercase tracking-wider">
                  Fecha/Hora
                </th>
                <th className="px-6 py-3.5 text-center text-xs font-semibold text-gray-100 uppercase tracking-wider">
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
              ) : movimientosList.length === 0 ? (
                <tr>
                  <td colSpan="7" className="px-6 py-12 text-center text-gray-500 text-sm">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <svg className="w-10 h-10 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth="1.5"
                          d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                        />
                      </svg>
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
                movimientosList.map((item) => {
                  const modeloZapato = item.inventario_talles?.modelos_zapatos;
                  const nombreModelo =
                    modeloZapato?.nombre_modelo ||
                    `Modelo #${item.inventario_talles?.id_modelo || '—'}`;
                  const nombreMarca = modeloZapato?.marcas?.nombre_marca;
                  const nombreCategoria = modeloZapato?.categorias?.nombre_categoria;
                  const talleValor = item.inventario_talles?.talle;
                  const esIngreso = item.tipo === 'INGRESO';

                  return (
                    <tr key={item.id_movimiento} className="hover:bg-gray-50 transition-colors">
                      {/* ID Movimiento */}
                      <td className="px-6 py-4 whitespace-nowrap text-center text-sm text-gray-500">
                        <span className="font-mono text-xs font-semibold px-2 py-1 bg-gray-100 text-gray-700 rounded border border-gray-200">
                          #{item.id_movimiento}
                        </span>
                      </td>

                      {/* Modelo */}
                      <td className="px-6 py-4 whitespace-nowrap text-center text-sm text-gray-900 font-medium">
                        <div className="flex flex-col items-center">
                          <span className="font-semibold text-gray-800">{nombreModelo}</span>
                          <div className="flex items-center justify-center gap-1.5 text-xs text-gray-400">
                            {nombreMarca && <span>Marca: {nombreMarca}</span>}
                            {nombreMarca && nombreCategoria && <span>•</span>}
                            {nombreCategoria && <span>{nombreCategoria}</span>}
                          </div>
                        </div>
                      </td>

                      {/* Talle */}
                      <td className="px-6 py-4 whitespace-nowrap text-center text-sm">
                        <span className="inline-flex items-center justify-center px-2.5 py-1 rounded-md text-xs font-bold bg-blue-50 text-blue-700 border border-blue-200">
                          Talle {formatTalle(talleValor)}
                        </span>
                      </td>

                      {/* Tipo */}
                      <td className="px-6 py-4 whitespace-nowrap text-center text-sm">
                        {esIngreso ? (
                          <span className="inline-flex items-center justify-center gap-1 min-w-24 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 border border-emerald-200">
                            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth="2.5"
                                d="M7 11l5-5m0 0l5 5m-5-5v12"
                              />
                            </svg>
                            INGRESO
                          </span>
                        ) : (
                          <span className="inline-flex items-center justify-center gap-1 min-w-24 px-2.5 py-1 rounded-full text-xs font-semibold bg-rose-100 text-rose-800 border border-rose-200">
                            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth="2.5"
                                d="M17 13l-5 5m0 0l-5-5m5 5V6"
                              />
                            </svg>
                            SALIDA
                          </span>
                        )}
                      </td>

                      {/* Cantidad */}
                      <td className="px-6 py-4 whitespace-nowrap text-center text-sm">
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
                      <td className="px-6 py-4 whitespace-nowrap text-center text-sm text-gray-600">
                        <span className="font-mono text-xs text-gray-700">
                          {formatFechaHora(item.fecha_hora)}
                        </span>
                      </td>

                      {/* Observación */}
                      <td
                        className="px-6 py-4 text-center text-sm text-gray-600 max-w-[150px] truncate"
                        title={item.observacion || ''}
                      >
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

        {/* 3. Paginación Unificada */}
        <Pagination
          currentPage={currentPage}
          totalPages={totalPages}
          itemsPerPage={pageSize}
          onPageChange={handlePageChange}
          onLimitChange={handlePageSizeChange}
          disabled={loading}
        />
      </div>

      {/* Modal: Registrar Nuevo Movimiento de Stock */}
      {isModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/50 backdrop-blur-xs"
          onMouseDown={(e) => {
            modalMouseDownInsideRef.current = e.target !== e.currentTarget;
          }}
          onClick={(e) => {
            if (!modalMouseDownInsideRef.current && e.target === e.currentTarget) {
              handleCloseModal();
            }
            modalMouseDownInsideRef.current = false;
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="movimiento-modal-title"
            className="bg-white rounded-xl shadow-2xl w-full max-w-lg max-h-[92vh] flex flex-col overflow-hidden transform transition-all border border-gray-100"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Cabecera del Modal */}
            <div className="px-5 py-3 bg-gray-900 text-white flex justify-between items-center shrink-0">
              <h2 id="movimiento-modal-title" className="text-base font-semibold flex items-center gap-2">
                <svg className="w-5 h-5 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v16m8-8H4" />
                </svg>
                <span>Registrar Movimiento</span>
              </h2>
              <button
                type="button"
                onClick={handleCloseModal}
                disabled={modalSubmitting}
                className="text-gray-400 hover:text-white text-2xl leading-none font-bold cursor-pointer"
                aria-label="Cerrar modal"
              >
                &times;
              </button>
            </div>

            {/* Formulario del Modal */}
            <form
              onSubmit={handleSubmitMovimiento}
              noValidate
              className="p-5 space-y-3 overflow-y-auto flex-1 min-h-0"
            >
              {modalError && (
                <div
                  role="alert"
                  className="mb-3 p-2.5 bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg flex items-start gap-2"
                >
                  <svg className="w-5 h-5 text-red-500 shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth="2"
                      d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                    />
                  </svg>
                  <span>{modalError}</span>
                </div>
              )}

              {/* Paso 1: Tipo de Operación */}
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-1">
                  Tipo de operación <span className="text-red-500">*</span>
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => handleChangeModalTipo('INGRESO')}
                    className={`py-1.5 px-3 rounded-lg border text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer transition ${
                      modalForm.tipo === 'INGRESO'
                        ? 'bg-emerald-50 border-emerald-500 text-emerald-700 shadow-xs ring-2 ring-emerald-200'
                        : 'border-gray-200 text-gray-600 hover:bg-gray-50'
                    }`}
                  >
                    <svg className="w-4 h-4 text-emerald-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v16m8-8H4" />
                    </svg>
                    <span>Ingreso</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleChangeModalTipo('SALIDA')}
                    className={`py-1.5 px-3 rounded-lg border text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer transition ${
                      modalForm.tipo === 'SALIDA'
                        ? 'bg-rose-50 border-rose-500 text-rose-700 shadow-xs ring-2 ring-rose-200'
                        : 'border-gray-200 text-gray-600 hover:bg-gray-50'
                    }`}
                  >
                    <svg className="w-4 h-4 text-rose-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M20 12H4" />
                    </svg>
                    <span>Egreso</span>
                  </button>
                </div>
                {modalForm.tipo === 'SALIDA' && (
                  <p className="text-xs text-gray-500 mt-1.5">
                    Incluye marcas, categorías y modelos inactivos para liquidar stock remanente.
                  </p>
                )}
              </div>

              {/* Paso 2: Filtro previo por Marca y/o Categoría */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <SearchableAutocompleteInput
                    label="Marca"
                    endpoint="/marcas"
                    queryParams={modalForm.tipo === 'INGRESO' ? ACTIVE_PARENT_PARAMS : null}
                    idField="id_marca"
                    nameField="nombre_marca"
                    idValue={modalForm.id_marca}
                    textValue={modalForm.marcaText}
                    formatOptionLabel={(item) =>
                      item.activa === false ? `${item.nombre_marca} (Inactiva)` : item.nombre_marca
                    }
                    onSelect={(opt) => handleModalSelectMarca(opt)}
                    onTextChange={handleModalMarcaTextChange}
                    placeholder="Ej: Nike, Adidas..."
                    emptyMessage="No se encontraron marcas para"
                    optionalLabel="-- Quitar selección de marca --"
                    disabled={modalSubmitting}
                    maxSuggestions={3}
                  />
                </div>

                <div>
                  <SearchableAutocompleteInput
                    label="Categoría"
                    endpoint="/categorias"
                    queryParams={modalForm.tipo === 'INGRESO' ? ACTIVE_PARENT_PARAMS : null}
                    idField="id_categoria"
                    nameField="nombre_categoria"
                    idValue={modalForm.id_categoria}
                    textValue={modalForm.categoriaText}
                    formatOptionLabel={(item) =>
                      item.activa === false
                        ? `${item.nombre_categoria} (Inactiva)`
                        : item.nombre_categoria
                    }
                    onSelect={(opt) => handleModalSelectCategoria(opt)}
                    onTextChange={handleModalCategoriaTextChange}
                    placeholder="Ej: Running, Casual..."
                    emptyMessage="No se encontraron categorías para"
                    optionalLabel="-- Quitar selección de categoría --"
                    disabled={modalSubmitting}
                    maxSuggestions={3}
                  />
                </div>
              </div>

              {/* Paso 3: Modelo acotado a la Marca y/o Categoría */}
              <SearchableAutocompleteInput
                label="Modelo"
                required
                endpoint="/zapatos"
                queryParams={modalModelParams}
                idField="id_modelo"
                nameField="nombre_modelo"
                idValue={modalForm.id_modelo}
                textValue={modalForm.modeloText}
                disabled={!isModalFunnelUnlocked || modalSubmitting}
                disabledPlaceholder="Elegí primero una marca o categoría..."
                formatOptionLabel={(item) => {
                  const base = item.marcas?.nombre_marca
                    ? `${item.nombre_modelo} - ${item.marcas.nombre_marca}`
                    : item.nombre_modelo;
                  const esInactivo =
                    item.activo === false ||
                    item.marca_activa === false ||
                    item.categoria_activa === false;
                  return esInactivo ? `${base} (Inactivo)` : base;
                }}
                onSelect={(opt) => handleModalSelectModelo(opt)}
                onTextChange={(val) => {
                  setModalForm((prev) => ({
                    ...prev,
                    modeloText: val,
                    ...(val === ''
                      ? { id_modelo: '', selectedModeloInactivo: false, id_inventario: '' }
                      : {}),
                  }));
                  if (!val) setModalTalles([]);
                }}
                placeholder="Buscar modelo por nombre..."
                emptyMessage="No se encontraron modelos para"
                optionalLabel="-- Seleccionar otro modelo --"
              />
              {modalErrors.id_modelo && modalErrors.id_modelo.type !== 'required' && (
                <p className="text-red-500 text-xs mt-1">{modalErrors.id_modelo.message}</p>
              )}

              {/* Campos 3 y 4: Talle y Cantidad */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="modal-talle" className="block text-sm font-semibold text-gray-700 mb-1">
                    Talle <span className="text-red-500">*</span>
                  </label>
                  {!modalForm.id_modelo ? (
                    <div className="relative">
                      <input
                        id="modal-talle"
                        type="text"
                        disabled
                        readOnly
                        placeholder="Elegí un modelo primero"
                        className="w-full pl-3 pr-10 py-2 border border-gray-200 bg-gray-100 rounded-lg text-sm text-gray-400 placeholder-gray-400 cursor-not-allowed italic focus:outline-none"
                      />
                      <div className="absolute inset-y-0 right-0 pr-2.5 flex items-center pointer-events-none text-gray-300">
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
                        </svg>
                      </div>
                    </div>
                  ) : (
                    <div className="relative">
                      <select
                        id="modal-talle"
                        value={modalForm.id_inventario}
                        onChange={(e) =>
                          setModalForm((prev) => ({ ...prev, id_inventario: e.target.value }))
                        }
                        required
                        disabled={loadingModalTalles || modalSubmitting}
                        className="w-full pl-3 pr-10 py-2 border border-gray-300 bg-white rounded-lg text-sm text-gray-800 cursor-pointer focus:outline-none focus:ring-2 focus:ring-blue-200 focus:border-blue-600 transition appearance-none"
                      >
                        {loadingModalTalles ? (
                          <option value="">Cargando talles...</option>
                        ) : modalTalles.length === 0 ? (
                          <option value="">Sin talles registrados</option>
                        ) : (
                          modalTalles.map((t) => (
                            <option key={t.id_inventario} value={t.id_inventario}>
                              Talle {formatTalle(t.talle)} — Stock: {t.stock_actual} un.
                            </option>
                          ))
                        )}
                      </select>
                      <div className="absolute inset-y-0 right-0 pr-2.5 flex items-center pointer-events-none text-gray-400">
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
                        </svg>
                      </div>
                    </div>
                  )}

                  {modalForm.id_modelo && !loadingModalTalles && modalTalles.length === 0 && (
                    <p className="text-xs text-amber-600 mt-1">
                      Sin talles creados en <strong>Stock</strong>.
                    </p>
                  )}
                </div>

                {/* Campo 4: Cantidad */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label htmlFor="modal-cantidad" className="block text-sm font-semibold text-gray-700">
                      Cantidad <span className="text-red-500">*</span>
                    </label>
                    {selectedModalTalle && (
                      <span className="text-xs text-gray-500">
                        Stock:{' '}
                        <strong className="text-gray-800">{selectedModalTalle.stock_actual}</strong>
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
                    onChange={(e) => {
                      setModalForm((prev) => ({ ...prev, cantidad: e.target.value }));
                      if (modalErrors.cantidad) {
                        setModalErrors((prev) => ({ ...prev, cantidad: null }));
                      }
                    }}
                    className={`w-full px-3 py-2 border rounded-lg text-sm text-gray-800 bg-white focus:outline-none focus:ring-2 transition ${
                      isSalidaExcedida
                        ? 'border-red-500 focus:ring-red-200'
                        : 'border-gray-300 focus:ring-blue-200 focus:border-blue-600'
                    }`}
                    placeholder="Ej: 5"
                  />
                  {modalErrors.cantidad && modalErrors.cantidad.type !== 'required' ? (
                    <p className="text-red-500 text-xs mt-1">{modalErrors.cantidad.message}</p>
                  ) : isSalidaExcedida ? (
                    <p className="text-xs text-red-600 mt-1 font-medium">
                      Supera el stock disponible ({selectedModalTalle?.stock_actual} un.).
                    </p>
                  ) : null}
                </div>
              </div>

              {/* Campo: Observación */}
              <div>
                <label htmlFor="modal-observacion" className="block text-sm font-semibold text-gray-700 mb-1">
                  Observación{' '}
                  <span className="text-gray-400 font-normal">(opcional, máximo 50 caracteres)</span>
                </label>
                <textarea
                  id="modal-observacion"
                  rows="2"
                  maxLength="50"
                  disabled={modalSubmitting}
                  value={modalForm.observacion}
                  onChange={(e) => {
                    setModalForm((prev) => ({ ...prev, observacion: e.target.value }));
                    if (modalErrors.observacion) {
                      setModalErrors((prev) => ({ ...prev, observacion: null }));
                    }
                  }}
                  placeholder="Ej: Reposición de mercadería por proveedor / Venta directa en mostrador"
                  className="w-full px-3 py-1.5 border border-gray-300 rounded-lg text-sm text-gray-800 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-200 focus:border-blue-600 transition resize-none"
                />
                {modalErrors.observacion && modalErrors.observacion.type !== 'required' && (
                  <p className="text-red-500 text-xs mt-1">{modalErrors.observacion.message}</p>
                )}
              </div>

              {/* Botones de Acción */}
              <div className="flex items-center justify-end gap-3 pt-3 border-t border-gray-100 shrink-0">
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
                  disabled={modalSubmitting}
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
                    <span>Registrar Movimiento</span>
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
