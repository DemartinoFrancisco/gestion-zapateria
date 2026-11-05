import { useState, useEffect, useCallback, useRef } from 'react';
import { useForm } from 'react-hook-form';
import api from '../api/axiosConfig';
import Pagination from '../components/Pagination';
import TotalIndicator from '../components/TotalIndicator';
import Toast from '../components/Toast';
import ConfirmModal from '../components/ConfirmModal';
import { useToast } from '../hooks/useToast';

/**
 * Página genérica reutilizable para catálogos simples (Marcas y Categorías).
 * - Búsqueda y paginación delegadas 100% al backend (sin filtrado sobre una sola página en memoria).
 * - Columna de estado propio (`activa`) con badge visual y UN único botón contextual (Inactivar / Activar).
 * - Protección contra respuestas fuera de orden (AbortController + secuencia incremental).
 */
export default function CatalogoPage({
  endpoint,
  idField,
  nameField,
  singular,
  singularCap,
  plural,
  pluralCap,
  gender = 'f',
  inputPlaceholder,
  searchPlaceholder,
  tableColumnHeader,
}) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState(null);

  // Paginación y contadores del servidor
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [totalPages, setTotalPages] = useState(1);
  const [totalItems, setTotalItems] = useState(0);
  const [totalGlobal, setTotalGlobal] = useState(0);

  // Búsqueda server-side con debounce
  const [searchTerm, setSearchTerm] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const searchTimerRef = useRef(null);
  const abortControllerRef = useRef(null);
  const requestSeqRef = useRef(0);
  const formMouseDownInsideRef = useRef(false);

  // Modal Crear / Editar
  const [modalMode, setModalMode] = useState(null); // 'create' | 'edit' | null
  const [selectedItem, setSelectedItem] = useState(null);
  const [serverError, setServerError] = useState('');

  // Modal de Confirmación y Toast compartidos
  const [confirmModal, setConfirmModal] = useState(null);
  const [isActionLoading, setIsActionLoading] = useState(false);
  const { toast, showToast, closeToast } = useToast();

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({
    defaultValues: {
      [nameField]: '',
    },
  });

  const buildListUrl = useCallback(
    (page, limit, search) => {
      const cleanSearch = (search || '').trim();
      const base = `${endpoint}?page=${page}&limit=${limit}`;
      return cleanSearch ? `${base}&search=${encodeURIComponent(cleanSearch)}` : base;
    },
    [endpoint],
  );

  const fetchItems = useCallback(
    async (page = 1, limit = pageSize, search = appliedSearch) => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
      const controller = new AbortController();
      abortControllerRef.current = controller;
      const reqId = ++requestSeqRef.current;
      const cleanSearch = (search || '').trim();

      try {
        setLoading(true);
        setFetchError(null);
        const response = await api.get(buildListUrl(page, limit, cleanSearch), {
          signal: controller.signal,
        });

        if (reqId !== requestSeqRef.current) return;

        const list = response.data?.data || [];
        const total = response.data?.meta?.total ?? list.length;
        setItems(list);
        setTotalPages(response.data?.meta?.lastPage || 1);
        setTotalItems(total);
        if (!cleanSearch) {
          setTotalGlobal(total);
        }
      } catch (err) {
        if (err.name === 'CanceledError' || err.code === 'ERR_CANCELED') return;
        if (reqId !== requestSeqRef.current) return;
        console.error(`Error al cargar las ${plural}`, err);
        setFetchError(`No se pudo conectar con el servidor para obtener las ${plural}.`);
      } finally {
        if (reqId === requestSeqRef.current) {
          setLoading(false);
        }
      }
    },
    [pageSize, appliedSearch, buildListUrl, plural],
  );

  useEffect(() => {
    fetchItems(1, 10, '');
    return () => {
      if (searchTimerRef.current) clearTimeout(searchTimerRef.current);
      if (abortControllerRef.current) abortControllerRef.current.abort();
    };
    // Carga inicial única al montar la pantalla
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Accesibilidad del modal Crear/Editar: bloqueo de scroll y cierre con Escape
  useEffect(() => {
    if (!modalMode) return undefined;
    formMouseDownInsideRef.current = false;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e) => {
      if (e.key === 'Escape' && !isSubmitting) {
        setModalMode(null);
        setSelectedItem(null);
        setServerError('');
        reset({ [nameField]: '' });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [modalMode, isSubmitting, reset, nameField]);

  const handlePageChange = (newPage) => {
    setCurrentPage(newPage);
    fetchItems(newPage, pageSize, appliedSearch);
  };

  const handleLimitChange = (newLimit) => {
    setPageSize(newLimit);
    setCurrentPage(1);
    fetchItems(1, newLimit, appliedSearch);
  };

  const handleSearchChange = (value) => {
    setSearchTerm(value);
    if (searchTimerRef.current) {
      clearTimeout(searchTimerRef.current);
    }
    searchTimerRef.current = setTimeout(() => {
      const clean = value.trim();
      setAppliedSearch(clean);
      setCurrentPage(1);
      fetchItems(1, pageSize, clean);
    }, 250);
  };

  const handleClearSearch = () => {
    if (searchTimerRef.current) {
      clearTimeout(searchTimerRef.current);
    }
    setSearchTerm('');
    setAppliedSearch('');
    setCurrentPage(1);
    fetchItems(1, pageSize, '');
  };

  const handleOpenCreate = () => {
    setModalMode('create');
    setSelectedItem(null);
    setServerError('');
    reset({ [nameField]: '' });
  };

  const handleOpenEdit = (item) => {
    setModalMode('edit');
    setSelectedItem(item);
    setServerError('');
    reset({ [nameField]: item[nameField] });
  };

  const handleCloseModal = () => {
    if (isSubmitting) return;
    setModalMode(null);
    setSelectedItem(null);
    setServerError('');
    reset({ [nameField]: '' });
  };

  const onInvalidForm = () => {
    setServerError('Faltan completar campos obligatorios');
  };

  const onSubmitForm = async (data) => {
    const cleanNombre = (data[nameField] || '').trim();
    if (!cleanNombre) {
      setServerError('Faltan completar campos obligatorios');
      return;
    }
    setServerError('');

    try {
      if (modalMode === 'create') {
        await api.post(endpoint, { [nameField]: cleanNombre });
        showToast(`${singularCap} "${cleanNombre}" creada exitosamente.`, 'success');
        fetchItems(currentPage, pageSize, appliedSearch);
      } else if (modalMode === 'edit') {
        const itemId = selectedItem[idField];
        const response = await api.patch(`${endpoint}/${itemId}`, {
          [nameField]: cleanNombre,
        });
        setItems((prev) =>
          prev.map((row) => (row[idField] === itemId ? response.data : row)),
        );
        showToast(`${singularCap} actualizada a "${cleanNombre}".`, 'success');
      }
      handleCloseModal();
    } catch (err) {
      const msg = err.response?.data?.message || 'Error al procesar la solicitud.';
      setServerError(Array.isArray(msg) ? msg.join(', ') : msg);
    }
  };

  const handlePromptDelete = (item) => {
    const itemId = item[idField];
    const itemName = item[nameField];
    setConfirmModal({
      title: `¿Eliminar la ${singular} "${itemName}"?`,
      iconType: 'danger',
      details: [
        `Esta acción intentará eliminar la ${singular} de la base de datos.`,
        `Importante: Si la ${singular} tiene modelos de zapatos asociados en inventario, el servidor rechazará la operación para proteger los datos.`,
      ],
      confirmText: `Sí, eliminar ${singular}`,
      confirmClass: 'bg-red-600 hover:bg-red-700',
      action: async () => {
        setConfirmModal(null);
        try {
          setIsActionLoading(true);
          await api.delete(`${endpoint}/${itemId}`);
          showToast(`${singularCap} "${itemName}" eliminada exitosamente.`, 'success');
          if (items.length === 1 && currentPage > 1) {
            handlePageChange(currentPage - 1);
          } else {
            fetchItems(currentPage, pageSize, appliedSearch);
          }
        } catch (err) {
          console.error(`Error al eliminar ${singular}:`, err);
          const msg = err.response?.data?.message || `No se pudo eliminar la ${singular}.`;
          showToast(Array.isArray(msg) ? msg.join(', ') : msg, 'error');
        } finally {
          setIsActionLoading(false);
        }
      },
    });
  };

  const handlePromptInactivar = (item) => {
    const itemId = item[idField];
    const itemName = item[nameField];
    setConfirmModal({
      title: `¿Inactivar zapatos de "${itemName}"?`,
      iconType: 'warning',
      details: [
        `La ${singular} pasará a estado Inactiva y se ocultarán del catálogo todos sus modelos de zapatos.`,
        'El stock físico en inventario permanecerá intacto para agotar existencias.',
      ],
      confirmText: 'Sí, inactivar zapatos',
      confirmClass: 'bg-amber-600 hover:bg-amber-700',
      action: async () => {
        setConfirmModal(null);
        try {
          setIsActionLoading(true);
          const response = await api.patch(`${endpoint}/${itemId}/inactivar-zapatos`);
          const count = response.data?.zapatosInactivados ?? 0;
          setItems((prev) =>
            prev.map((row) => (row[idField] === itemId ? { ...row, activa: false } : row)),
          );
          showToast(
            `Zapatos de "${itemName}" inactivados. Modelos ocultados del catálogo: ${count}.`,
            'success',
          );
        } catch (err) {
          console.error(`Error al inactivar zapatos de la ${singular}:`, err);
          const msg = err.response?.data?.message || 'Error al inactivar zapatos.';
          showToast(Array.isArray(msg) ? msg.join(', ') : msg, 'error');
        } finally {
          setIsActionLoading(false);
        }
      },
    });
  };

  const handlePromptActivar = (item) => {
    const itemId = item[idField];
    const itemName = item[nameField];
    setConfirmModal({
      title: `¿Reactivar zapatos de "${itemName}"?`,
      iconType: 'success',
      details: [
        `La ${singular} volverá a estado Activa y se restaurarán sus modelos que no hayan sido discontinuados individualmente.`,
      ],
      confirmText: 'Sí, reactivar zapatos',
      confirmClass: 'bg-emerald-600 hover:bg-emerald-700',
      action: async () => {
        setConfirmModal(null);
        try {
          setIsActionLoading(true);
          const response = await api.patch(`${endpoint}/${itemId}/activar-zapatos`);
          const count = response.data?.zapatosReactivados ?? 0;
          setItems((prev) =>
            prev.map((row) => (row[idField] === itemId ? { ...row, activa: true } : row)),
          );
          showToast(
            `Zapatos de "${itemName}" reactivados. Modelos restaurados en catálogo: ${count}.`,
            'success',
          );
        } catch (err) {
          console.error(`Error al reactivar zapatos de la ${singular}:`, err);
          const msg = err.response?.data?.message || 'Error al reactivar zapatos.';
          showToast(Array.isArray(msg) ? msg.join(', ') : msg, 'error');
        } finally {
          setIsActionLoading(false);
        }
      },
    });
  };

  return (
    <div className="p-8 bg-gray-50 min-h-screen">
      <Toast toast={toast} onClose={closeToast} />

      {/* Cabecera Principal */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">Gestión de {pluralCap}</h1>
        </div>
        <button
          type="button"
          onClick={handleOpenCreate}
          className="inline-flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 text-white font-medium px-4 py-2.5 rounded-lg shadow hover:shadow-md transition cursor-pointer"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v16m8-8H4" />
          </svg>
          <span>Nueva {singularCap}</span>
        </button>
      </div>

      {/* Barra de Búsqueda Server-Side */}
      <div className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-4 rounded-xl border border-gray-200 shadow-xs">
        <div className="relative flex-1 max-w-md">
          <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-gray-400">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
          </div>
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => handleSearchChange(e.target.value)}
            placeholder={searchPlaceholder}
            className="w-full pl-10 pr-9 py-2 text-sm bg-gray-50 border border-gray-300 rounded-lg text-gray-800 placeholder-gray-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition"
          />
          {searchTerm && (
            <button
              type="button"
              onClick={handleClearSearch}
              className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-400 hover:text-gray-600 cursor-pointer"
              title="Limpiar búsqueda"
            >
              &times;
            </button>
          )}
        </div>

        <TotalIndicator
          total={totalItems}
          totalGlobal={totalGlobal || totalItems}
          hasFilters={Boolean(appliedSearch)}
          singular={singular}
          plural={plural}
          gender={gender}
        />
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
            type="button"
            onClick={() => fetchItems(currentPage, pageSize, appliedSearch)}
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
              <th className="w-24 px-6 py-3.5 text-center text-xs font-semibold text-gray-100 uppercase tracking-wider">
                ID
              </th>
              <th className="px-6 py-3.5 text-center text-xs font-semibold text-gray-100 uppercase tracking-wider">
                {tableColumnHeader}
              </th>
              <th className="w-36 px-6 py-3.5 text-center text-xs font-semibold text-gray-100 uppercase tracking-wider">
                Estado
              </th>
              <th className="w-72 px-6 py-3.5 text-center text-xs font-semibold text-gray-100 uppercase tracking-wider">
                Acciones
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200 bg-white">
            {loading ? (
              <tr>
                <td colSpan="4" className="px-6 py-12 text-center text-gray-500">
                  <div className="flex flex-col items-center justify-center gap-3">
                    <div className="w-7 h-7 border-3 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
                    <span className="text-sm">Cargando {plural} desde la base de datos...</span>
                  </div>
                </td>
              </tr>
            ) : items.length === 0 ? (
              <tr>
                <td colSpan="4" className="px-6 py-12 text-center text-gray-500">
                  <div className="flex flex-col items-center justify-center gap-2">
                    <svg className="w-10 h-10 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4" />
                    </svg>
                    {appliedSearch ? (
                      <>
                        <p className="font-medium text-gray-700">
                          No se encontraron {plural} para "{appliedSearch}".
                        </p>
                        <button
                          type="button"
                          onClick={handleClearSearch}
                          className="text-xs text-blue-600 hover:underline cursor-pointer"
                        >
                          Limpiar filtro de búsqueda
                        </button>
                      </>
                    ) : (
                      <>
                        <p className="font-medium text-gray-600">No hay {plural} registradas.</p>
                        <p className="text-xs text-gray-400">
                          Hacé clic en "+ Nueva {singularCap}" para dar de alta la primera.
                        </p>
                      </>
                    )}
                  </div>
                </td>
              </tr>
            ) : (
              items.map((item) => {
                const isActiva = item.activa !== false;
                return (
                  <tr key={item[idField]} className="hover:bg-gray-50/80 transition-colors">
                    <td className="px-6 py-4 whitespace-nowrap text-center text-sm text-gray-900 font-semibold">
                      <span className="inline-block px-2 py-0.5 bg-gray-100 text-gray-700 rounded text-xs font-mono">
                        #{item[idField]}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-center text-sm text-gray-800 font-medium">
                      {item[nameField]}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-center">
                      {isActiva ? (
                        <span className="inline-flex items-center justify-center gap-1 min-w-20 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 border border-emerald-200">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                          Activa
                        </span>
                      ) : (
                        <span className="inline-flex items-center justify-center gap-1 min-w-20 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-gray-100 text-gray-600 border border-gray-200">
                          <span className="w-1.5 h-1.5 rounded-full bg-gray-400"></span>
                          Inactiva
                        </span>
                      )}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-center text-sm">
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleOpenEdit(item)}
                          title={`Editar nombre de la ${singular}`}
                          className="inline-flex items-center justify-center gap-1 w-20 px-2.5 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-md transition cursor-pointer border border-blue-200"
                        >
                          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                          </svg>
                          <span>Editar</span>
                        </button>

                        {isActiva ? (
                          <button
                            type="button"
                            onClick={() => handlePromptInactivar(item)}
                            title={`Ocultar del catálogo los zapatos de esta ${singular}`}
                            className="inline-flex items-center justify-center gap-1 w-24 px-2.5 py-1.5 text-xs font-medium text-amber-700 bg-amber-50 hover:bg-amber-100 rounded-md transition cursor-pointer border border-amber-200"
                          >
                            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636" />
                            </svg>
                            <span>Inactivar</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handlePromptActivar(item)}
                            title={`Reactivar catálogo de zapatos de esta ${singular}`}
                            className="inline-flex items-center justify-center gap-1 w-24 px-2.5 py-1.5 text-xs font-medium text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded-md transition cursor-pointer border border-emerald-200"
                          >
                            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                            </svg>
                            <span>Activar</span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => handlePromptDelete(item)}
                          title={`Eliminar ${singular} definitivamente`}
                          className="inline-flex items-center justify-center gap-1 w-20 px-2.5 py-1.5 text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 rounded-md transition cursor-pointer border border-red-200"
                        >
                          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                          </svg>
                          <span>Borrar</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>

        <Pagination
          currentPage={currentPage}
          totalPages={totalPages}
          itemsPerPage={pageSize}
          onPageChange={handlePageChange}
          onLimitChange={handleLimitChange}
          disabled={loading}
        />
      </div>

      {/* MODAL: Crear / Editar */}
      {modalMode && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
          onMouseDown={(e) => {
            formMouseDownInsideRef.current = e.target !== e.currentTarget;
          }}
          onClick={(e) => {
            if (!formMouseDownInsideRef.current && e.target === e.currentTarget) {
              handleCloseModal();
            }
            formMouseDownInsideRef.current = false;
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="catalogo-form-modal-title"
            className="bg-white rounded-xl shadow-2xl w-full max-w-md overflow-hidden transform transition-all border border-gray-100"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 bg-gray-900 text-white flex justify-between items-center">
              <h2 id="catalogo-form-modal-title" className="text-lg font-semibold flex items-center gap-2">
                {modalMode === 'create' ? (
                  <>
                    <svg className="w-5 h-5 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v16m8-8H4" />
                    </svg>
                    <span>Nueva {singularCap}</span>
                  </>
                ) : (
                  <>
                    <svg className="w-5 h-5 text-amber-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                    </svg>
                    <span>Editar {singularCap}</span>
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

            <form onSubmit={handleSubmit(onSubmitForm, onInvalidForm)} noValidate className="p-6">
              {serverError && (
                <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg flex items-start gap-2">
                  <svg className="w-5 h-5 text-red-500 shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <span>{serverError}</span>
                </div>
              )}

              <div className="mb-6">
                <label htmlFor={nameField} className="block text-sm font-semibold text-gray-700 mb-1">
                  {singularCap} <span className="text-red-500">*</span>
                </label>
                <input
                  id={nameField}
                  type="text"
                  placeholder={inputPlaceholder}
                  autoFocus
                  disabled={isSubmitting}
                  {...register(nameField, {
                    required: `El nombre de la ${singular} es obligatorio.`,
                    maxLength: {
                      value: 50,
                      message: 'El nombre no puede superar los 50 caracteres.',
                    },
                    validate: (val) => {
                      if (val && val.trim().length === 0) return 'El nombre no puede contener solo espacios.';
                      return true;
                    },
                  })}
                  className="w-full px-3.5 py-2.5 border border-gray-300 rounded-lg text-gray-800 placeholder-gray-400 text-sm focus:outline-none focus:ring-2 focus:ring-blue-200 focus:border-blue-600 transition"
                />
                {errors[nameField] && errors[nameField].type !== 'required' && (
                  <p className="text-red-500 text-xs mt-1">{errors[nameField].message}</p>
                )}
                <p className="text-xs text-gray-400 mt-1">Máximo 50 caracteres. No se permiten nombres repetidos.</p>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-gray-100">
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
                    <span>{modalMode === 'create' ? `Guardar ${singularCap}` : 'Actualizar'}</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        modal={confirmModal}
        isLoading={isActionLoading}
        onClose={() => !isActionLoading && setConfirmModal(null)}
      />
    </div>
  );
}
