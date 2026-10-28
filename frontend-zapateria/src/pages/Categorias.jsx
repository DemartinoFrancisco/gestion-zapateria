import { useState, useEffect, useCallback, useMemo } from 'react';
import { useForm } from 'react-hook-form';
import api from '../api/axiosConfig';

export default function Categorias() {
  const [categorias, setCategorias] = useState([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState(null);

  // Paginación
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const [searchTerm, setSearchTerm] = useState('');

  // Modal para Crear / Editar Categoría (react-hook-form)
  const [modalMode, setModalMode] = useState(null);
  const [selectedCategoria, setSelectedCategoria] = useState(null);
  const [serverError, setServerError] = useState('');

  // Modal de Confirmación genérico para acciones de impacto
  const [confirmModal, setConfirmModal] = useState(null);
  const [isActionLoading, setIsActionLoading] = useState(false);

  const [toast, setToast] = useState(null);

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => {
      setToast(null);
    }, 4500);
  };

  // react-hook-form
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({
    defaultValues: {
      nombre_categoria: '',
    },
  });

  // GET /categorias: Obtener listado de categorías con paginación
  const fetchCategorias = useCallback(async (page = 1) => {
    try {
      setLoading(true);
      setFetchError(null);
      const response = await api.get(`/categorias?page=${page}&limit=10`);
      setCategorias(response.data?.data || []);
      setTotalPages(response.data?.meta?.lastPage || 1);
    } catch (err) {
      console.error('Error al cargar las categorías', err);
      setFetchError('No se pudo conectar con el servidor para obtener las categorías.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let isCancelled = false;

    async function loadInitial() {
      try {
        const response = await api.get('/categorias?page=1&limit=10');
        if (!isCancelled) {
          setCategorias(response.data?.data || []);
          setTotalPages(response.data?.meta?.lastPage || 1);
          setFetchError(null);
        }
      } catch (err) {
        if (!isCancelled) {
          console.error('Error al cargar las categorías', err);
          setFetchError('No se pudo conectar con el servidor para obtener las categorías.');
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

  const handlePageChange = (newPage) => {
    setCurrentPage(newPage);
    fetchCategorias(newPage);
  };

  const handlePrevPage = () => {
    if (currentPage > 1) {
      handlePageChange(currentPage - 1);
    }
  };

  // Filtrado por Nombre o por ID
  const filteredCategorias = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    if (!term) return categorias;

    return categorias.filter((categoria) => {
      const matchName = categoria.nombre_categoria?.toLowerCase().includes(term);
      const matchId = categoria.id_categoria?.toString().includes(term);
      return matchName || matchId;
    });
  }, [categorias, searchTerm]);

  // Si hay búsqueda, las páginas se calculan sobre los resultados filtrados.
  // Si no hay búsqueda, se usa el totalPages del backend.
  const effectiveTotalPages = useMemo(() => {
    if (searchTerm.trim()) {
      return Math.ceil(filteredCategorias.length / 10) || 1;
    }
    return totalPages;
  }, [searchTerm, filteredCategorias.length, totalPages]);

  const handleNextPage = () => {
    if (currentPage < effectiveTotalPages && filteredCategorias.length >= 10) {
      handlePageChange(currentPage + 1);
    }
  };

  // Manejador de cambio en el buscador: si no estamos en la página 1, se vuelve a la página 1
  const handleSearchChange = (value) => {
    setSearchTerm(value);
    if (currentPage !== 1) {
      handlePageChange(1);
    }
  };

  // Limpiar filtro de búsqueda: limpia el texto y retorna a la página 1
  const handleClearSearch = () => {
    setSearchTerm('');
    if (currentPage !== 1) {
      handlePageChange(1);
    }
  };

  // Abrir Modal Crear
  const handleOpenCreate = () => {
    setModalMode('create');
    setSelectedCategoria(null);
    setServerError('');
    reset({ nombre_categoria: '' });
  };

  // Abrir Modal Editar
  const handleOpenEdit = (categoria) => {
    setModalMode('edit');
    setSelectedCategoria(categoria);
    setServerError('');
    reset({ nombre_categoria: categoria.nombre_categoria });
  };

  // Cerrar Modal Crear/Editar
  const handleCloseModal = () => {
    if (isSubmitting) return;
    setModalMode(null);
    setSelectedCategoria(null);
    setServerError('');
    reset({ nombre_categoria: '' });
  };

  // POST /categorias o PATCH /categorias/:id
  const onSubmitCategoria = async (data) => {
    const cleanNombre = data.nombre_categoria.trim();
    setServerError('');

    try {
      if (modalMode === 'create') {
        await api.post('/categorias', { nombre_categoria: cleanNombre });
        showToast(`Categoría "${cleanNombre}" creada exitosamente.`, 'success');
        fetchCategorias(currentPage);
      } else if (modalMode === 'edit') {
        const response = await api.patch(`/categorias/${selectedCategoria.id_categoria}`, {
          nombre_categoria: cleanNombre,
        });
        setCategorias((prev) =>
          prev.map((c) => (c.id_categoria === selectedCategoria.id_categoria ? response.data : c))
        );
        showToast(`Categoría actualizada a "${cleanNombre}".`, 'success');
      }
      handleCloseModal();
    } catch (err) {
      const msg = err.response?.data?.message || 'Error al procesar la solicitud.';
      setServerError(Array.isArray(msg) ? msg.join(', ') : msg);
    }
  };

  // ───────────────────────────────────────────────────────────────────────────
  // ACCIONES ESPECÍFICAS POR FILA (Modales de Confirmación de Alto Impacto)
  // ───────────────────────────────────────────────────────────────────────────

  // 1. DELETE /categorias/:id (Hard Delete con confirmación modal)
  const handlePromptDelete = (categoria) => {
    setConfirmModal({
      title: `¿Eliminar la categoría "${categoria.nombre_categoria}"?`,
      iconType: 'danger',
      details: [
        'Esta acción intentará eliminar la categoría de la base de datos.',
        'Importante: Si la categoría tiene modelos de zapatos asociados en inventario, el servidor rechazará la operación para proteger los datos.',
      ],
      confirmText: 'Sí, eliminar categoría',
      confirmClass: 'bg-red-600 hover:bg-red-700',
      action: async () => {
        setConfirmModal(null);
        try {
          setIsActionLoading(true);
          await api.delete(`/categorias/${categoria.id_categoria}`);
          showToast(`Categoría "${categoria.nombre_categoria}" eliminada exitosamente.`, 'success');
          if (categorias.length === 1 && currentPage > 1) {
            handlePageChange(currentPage - 1);
          } else {
            fetchCategorias(currentPage);
          }
        } catch (err) {
          console.error('Error al eliminar categoría:', err);
          const msg = err.response?.data?.message || 'No se pudo eliminar la categoría.';
          showToast(Array.isArray(msg) ? msg.join(', ') : msg, 'error');
        } finally {
          setIsActionLoading(false);
        }
      },
    });
  };

  // 2. PATCH /categorias/:id/inactivar-zapatos (Baja lógica masiva con confirmación modal)
  const handlePromptInactivar = (categoria) => {
    setConfirmModal({
      title: `¿Inactivar zapatos de "${categoria.nombre_categoria}"?`,
      iconType: 'warning',
      details: [
        'Se inactivaran todos los modelos de esta categoría.',
        'Los modelos quedarán ocultos del catálogo de zapatos.',
        'El stock físico en inventario permanecerá intacto para agotar existencias.',
      ],
      confirmText: 'Sí, inactivar zapatos',
      confirmClass: 'bg-amber-600 hover:bg-amber-700',
      action: async () => {
        setConfirmModal(null);
        try {
          setIsActionLoading(true);
          const response = await api.patch(
            `/categorias/${categoria.id_categoria}/inactivar-zapatos`
          );
          const count = response.data?.zapatosInactivados ?? 0;
          showToast(
            `Zapatos de "${categoria.nombre_categoria}" inactivados. Modelos ocultados del catálogo: ${count}.`,
            'success'
          );
        } catch (err) {
          console.error('Error al inactivar zapatos de la categoría:', err);
          const msg =
            err.response?.data?.message ||
            'Error al inactivar los zapatos de la categoría.';
          showToast(Array.isArray(msg) ? msg.join(', ') : msg, 'error');
        } finally {
          setIsActionLoading(false);
        }
      },
    });
  };

  // 3. PATCH /categorias/:id/activar-zapatos (Reactivación masiva con confirmación modal)
  const handlePromptActivar = (categoria) => {
    setConfirmModal({
      title: `¿Reactivar zapatos de "${categoria.nombre_categoria}"?`,
      iconType: 'success',
      details: [
        'Se reactivarán todos los modelos de esta categoría(que estaban desactivados solo porque la categoría estaba en desuso).',
      ],
      confirmText: 'Sí, reactivar zapatos',
      confirmClass: 'bg-emerald-600 hover:bg-emerald-700',
      action: async () => {
        setConfirmModal(null);
        try {
          setIsActionLoading(true);
          const response = await api.patch(
            `/categorias/${categoria.id_categoria}/activar-zapatos`
          );
          const count = response.data?.zapatosReactivados ?? 0;
          showToast(
            `Zapatos de "${categoria.nombre_categoria}" reactivados. Modelos restaurados en catálogo: ${count}.`,
            'success'
          );
        } catch (err) {
          console.error('Error al reactivar zapatos de la categoría:', err);
          const msg =
            err.response?.data?.message ||
            'Error al reactivar los zapatos de la categoría.';
          showToast(Array.isArray(msg) ? msg.join(', ') : msg, 'error');
        } finally {
          setIsActionLoading(false);
        }
      },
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
          <h1 className="text-2xl font-bold text-gray-800">Gestión de Categorías</h1>
        </div>
        <button
          onClick={handleOpenCreate}
          className="inline-flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 text-white font-medium px-4 py-2.5 rounded-lg shadow hover:shadow-md transition cursor-pointer"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v16m8-8H4" />
          </svg>
          <span>Nueva Categoría</span>
        </button>
      </div>

      {/* Barra de Filtro / Búsqueda en tiempo real */}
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
            placeholder="Buscar categoría por nombre o por ID..."
            className="w-full pl-10 pr-9 py-2 text-sm bg-gray-50 border border-gray-300 rounded-lg text-gray-800 placeholder-gray-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition"
          />
          {searchTerm && (
            <button
              onClick={handleClearSearch}
              className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-400 hover:text-gray-600 cursor-pointer"
              title="Limpiar búsqueda"
            >
              &times;
            </button>
          )}
        </div>

        <div className="text-xs text-gray-500 font-medium">
          Total: <span className="font-semibold text-gray-800">{filteredCategorias.length}</span> {filteredCategorias.length === 1 ? 'categoría' : 'categorías'} {searchTerm && `(filtradas de ${categorias.length})`}
        </div>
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
            onClick={() => fetchCategorias(currentPage)}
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
                Nombre de Categoría
              </th>
              <th className="w-64 px-6 py-3.5 text-right text-xs font-semibold text-gray-100 uppercase tracking-wider">
                Acciones
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200 bg-white">
            {loading ? (
              <tr>
                <td colSpan="3" className="px-6 py-12 text-center text-gray-500">
                  <div className="flex flex-col items-center justify-center gap-3">
                    <div className="w-7 h-7 border-3 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
                    <span className="text-sm">Cargando categorías desde la base de datos...</span>
                  </div>
                </td>
              </tr>
            ) : filteredCategorias.length === 0 ? (
              <tr>
                <td colSpan="3" className="px-6 py-12 text-center text-gray-500">
                  <div className="flex flex-col items-center justify-center gap-2">
                    <svg className="w-10 h-10 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4" />
                    </svg>
                    {searchTerm ? (
                      <>
                        <p className="font-medium text-gray-700">No se encontraron categorías para "{searchTerm}".</p>
                        <button
                          onClick={handleClearSearch}
                          className="text-xs text-blue-600 hover:underline cursor-pointer"
                        >
                          Limpiar filtro de búsqueda
                        </button>
                      </>
                    ) : (
                      <>
                        <p className="font-medium text-gray-600">No hay categorías registradas.</p>
                        <p className="text-xs text-gray-400">Hacé clic en "+ Nueva Categoría" para dar de alta la primera.</p>
                      </>
                    )}
                  </div>
                </td>
              </tr>
            ) : (
              filteredCategorias.map((categoria) => (
                <tr key={categoria.id_categoria} className="hover:bg-gray-50/80 transition-colors">
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900 font-semibold">
                    <span className="inline-block px-2 py-0.5 bg-gray-100 text-gray-700 rounded text-xs font-mono">
                      #{categoria.id_categoria}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-800 font-medium">
                    {categoria.nombre_categoria}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-right text-sm">
                    <div className="flex items-center justify-end gap-1.5">
                      {/* 1. Botón Editar (PATCH /categorias/:id) */}
                      <button
                        onClick={() => handleOpenEdit(categoria)}
                        title="Editar nombre de la categoría"
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-md transition cursor-pointer border border-blue-200"
                      >
                        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                        </svg>
                        <span>Editar</span>
                      </button>

                      {/* 2. Botón Activar Zapatos (PATCH /categorias/:id/activar-zapatos) */}
                      <button
                        onClick={() => handlePromptActivar(categoria)}
                        title="Reactivar catálogo de zapatos de esta categoría"
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded-md transition cursor-pointer border border-emerald-200"
                      >
                        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                        <span>Activar</span>
                      </button>

                      {/* 3. Botón Inactivar Zapatos (PATCH /categorias/:id/inactivar-zapatos) */}
                      <button
                        onClick={() => handlePromptInactivar(categoria)}
                        title="Ocultar del catálogo los zapatos de esta categoría"
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-amber-700 bg-amber-50 hover:bg-amber-100 rounded-md transition cursor-pointer border border-amber-200"
                      >
                        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636" />
                        </svg>
                        <span>Inactivar</span>
                      </button>

                      {/* 4. Botón Eliminar Categoría - Hard Delete (DELETE /categorias/:id) */}
                      <button
                        onClick={() => handlePromptDelete(categoria)}
                        title="Eliminar categoría definitivamente"
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 rounded-md transition cursor-pointer border border-red-200"
                      >
                        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                        </svg>
                        <span>Borrar</span>
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>

        {/* Controles de Paginación */}
        <div className="flex flex-col sm:flex-row items-center justify-between px-6 py-4 bg-gray-50 border-t border-gray-200 gap-3">
          <button
            type="button"
            onClick={handlePrevPage}
            disabled={currentPage <= 1 || loading}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition cursor-pointer shadow-xs"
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
            onClick={handleNextPage}
            disabled={currentPage >= effectiveTotalPages || filteredCategorias.length < 10 || loading}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition cursor-pointer shadow-xs"
          >
            <span>Siguiente</span>
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5l7 7-7 7" />
            </svg>
          </button>
        </div>
      </div>

      {/* MODAL: Crear / Editar Categoría (react-hook-form) */}
      {modalMode && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
          onClick={handleCloseModal}
        >
          <div
            className="bg-white rounded-xl shadow-2xl w-full max-w-md overflow-hidden transform transition-all border border-gray-100"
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
                    <span>Nueva Categoría</span>
                  </>
                ) : (
                  <>
                    <svg className="w-5 h-5 text-amber-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                    </svg>
                    <span>Editar Categoría</span>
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
            <form onSubmit={handleSubmit(onSubmitCategoria)} className="p-6">
              {serverError && (
                <div className="mb-4 p-3 bg-red-50 border-l-4 border-red-500 text-red-700 text-sm rounded">
                  {serverError}
                </div>
              )}

              <div className="mb-6">
                <label
                  htmlFor="nombre_categoria"
                  className="block text-sm font-semibold text-gray-700 mb-2"
                >
                  Nombre de la categoría <span className="text-red-500">*</span>
                </label>
                <input
                  id="nombre_categoria"
                  type="text"
                  placeholder="Ej: Zapatillas, Botas, Sandalias..."
                  autoFocus
                  disabled={isSubmitting}
                  {...register('nombre_categoria', {
                    required: 'El nombre de la categoría es obligatorio.',
                    maxLength: {
                      value: 50,
                      message: 'El nombre no puede superar los 50 caracteres.',
                    },
                    validate: (val) =>
                      val.trim().length > 0 || 'El nombre no puede estar vacío ni contener solo espacios.',
                  })}
                  className={`w-full px-3.5 py-2.5 border rounded-lg text-gray-800 placeholder-gray-400 text-sm focus:outline-none focus:ring-2 transition ${
                    errors.nombre_categoria
                      ? 'border-red-500 focus:ring-red-200'
                      : 'border-gray-300 focus:ring-blue-200 focus:border-blue-600'
                  }`}
                />
                {errors.nombre_categoria && (
                  <p className="text-xs text-red-600 mt-1 font-medium">
                    {errors.nombre_categoria.message}
                  </p>
                )}
                <p className="text-xs text-gray-400 mt-1">Máximo 50 caracteres. No se permiten nombres repetidos.</p>
              </div>

              {/* Botones */}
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
                    <span>{modalMode === 'create' ? 'Guardar Categoría' : 'Actualizar'}</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* MODAL DE CONFIRMACIÓN: Inactivar / Activar / Eliminar */}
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
                  <p className="text-xs text-gray-500 mt-0.5">{confirmModal.subtitle}</p>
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
