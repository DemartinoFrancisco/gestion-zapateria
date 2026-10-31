import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, fireEvent } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import Zapatos from './Zapatos'
import api from '../api/axiosConfig'

/**
 * la tarea de esta página es:
 * Administrar el catálogo de modelos de zapatos:
 * - Listar zapatos con marca, categoría, precio formateado y estado activo/inactivo.
 * - Filtros avanzados por marca, categoría, estado y rango de precios.
 * - Crear nuevos modelos y editar existentes mediante modales con validaciones.
 * - Inactivar y reactivar modelos con modal de confirmación.
 * - Ajuste masivo de precios porcentual con filtros opcionales.
 * - Paginación unificada.
 */

vi.mock('../api/axiosConfig', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  },
}))

describe('Página Zapatos', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  // Helper(función reutilizable en todos los tests) para simular las 3 llamadas concurrentes iniciales: marcas, categorias y zapatos(las 3 listas que necesita la pantalla de zapatos para dibujarse)
  const mockInitialLoad = (zapatosList = [], meta = { total: 0, lastPage: 1 }) => {
    api.get.mockImplementation((url) => {
      if (url.includes('/marcas')) {
        return Promise.resolve({
          data: {
            data: [
              { id_marca: 1, nombre_marca: 'Nike' },
              { id_marca: 2, nombre_marca: 'Adidas' },
            ],
          },
        })
      }
      if (url.includes('/categorias')) {
        return Promise.resolve({
          data: {
            data: [
              { id_categoria: 10, nombre_categoria: 'Running' },
              { id_categoria: 20, nombre_categoria: 'Urbana' },
            ],
          },
        })
      }
      if (url.includes('/zapatos')) {
        return Promise.resolve({
          data: {
            data: zapatosList,
            meta,
          },
        })
      }
      return Promise.resolve({ data: [] })
    })
  }

  it('muestra el estado de carga y luego lista los zapatos devueltos por la API', async () => {
    // 1. ARRANGE
    const mockZapatos = [
      {
        id_modelo: 1,
        nombre_modelo: 'Air Zoom Pegasus',
        id_marca: 1,
        id_categoria: 10,
        precio_lista: 85000,
        activo: true,
        marcas: { id_marca: 1, nombre_marca: 'Nike' },
        categorias: { id_categoria: 10, nombre_categoria: 'Running' },
      },
      {
        id_modelo: 2,
        nombre_modelo: 'Superstar',
        id_marca: 2,
        id_categoria: 20,
        precio_lista: 60000,
        activo: false,
        marcas: { id_marca: 2, nombre_marca: 'Adidas' },
        categorias: { id_categoria: 20, nombre_categoria: 'Urbana' },
      },
    ]
    mockInitialLoad(mockZapatos, { total: 2, lastPage: 1 })

    // 2. ACT
    render(<Zapatos />)

    // 3. ASSERT
    // Spinner inicial
    expect(screen.getByText(/Cargando catálogo de zapatos.../i)).toBeInTheDocument()

    // Filas cargadas en la tabla
    expect(await screen.findByText('Air Zoom Pegasus')).toBeInTheDocument()
    expect(screen.getByText('Superstar')).toBeInTheDocument()
    expect(screen.getByText('Nike')).toBeInTheDocument()
    expect(screen.getByText('Running')).toBeInTheDocument()
    expect(screen.getByText('Activo')).toBeInTheDocument()
    expect(screen.getByText('Inactivo')).toBeInTheDocument()
  })

  it('muestra mensaje cuando no hay zapatos registrados', async () => {
    // 1. ARRANGE
    mockInitialLoad([], { total: 0, lastPage: 1 })

    // 2. ACT
    render(<Zapatos />)

    // 3. ASSERT
    expect(
      await screen.findByText('No se encontraron modelos de zapatos con los filtros actuales.')
    ).toBeInTheDocument()
  })

  it('muestra mensaje de error y permite reintentar si la API falla', async () => {
    // 1. ARRANGE
    const user = userEvent.setup()
    api.get.mockRejectedValueOnce(new Error('Network error'))

    render(<Zapatos />)

    // 3. ASSERT inicial
    expect(
      await screen.findByText('No se pudo conectar con el servidor para obtener los zapatos.')
    ).toBeInTheDocument()

    // 2. ACT
    // Simulamos respuesta OK para el reintento
    mockInitialLoad([
      {
        id_modelo: 1,
        nombre_modelo: 'Air Force 1',
        precio_lista: 90000,
        activo: true,
      },
    ])
    await user.click(screen.getByRole('button', { name: /reintentar/i }))

    // 3. ASSERT final
    expect(await screen.findByText('Air Force 1')).toBeInTheDocument()
  })

  it('aplica filtros avanzados de búsqueda y permite restablecerlos', async () => {
    // 1. ARRANGE
    const user = userEvent.setup()
    mockInitialLoad([
      { id_modelo: 1, nombre_modelo: 'Zapato 1', activo: true, precio_lista: 50000 },
    ])

    render(<Zapatos />)
    expect(await screen.findByText('Zapato 1')).toBeInTheDocument()

    // 2. ACT
    // Filtramos por estado inactivo y precio mínimo
    const selectEstado = screen.getByLabelText(/Estado/i)
    await user.selectOptions(selectEstado, 'false')

    const inputPrecioMin = screen.getByPlaceholderText('$ 0.00')
    await user.type(inputPrecioMin, '30000')

    await user.click(screen.getByRole('button', { name: /^Buscar$/i }))

    // 3. ASSERT
    // Comprobamos que llamó a /zapatos con los query params correspondientes
    await waitFor(() => {
      expect(api.get).toHaveBeenCalledWith(
        '/zapatos',
        expect.objectContaining({
          params: expect.objectContaining({
            activo: false,
            precioMin: 30000,
            page: 1,
          }),
        })
      )
    })

    // ACT 2: Limpiar filtros
    await user.click(screen.getByRole('button', { name: /limpiar filtros/i }))

    // ASSERT 2: Vuelve a consultar sin filtros
    await waitFor(() => {
      expect(api.get).toHaveBeenCalledWith(
        '/zapatos',
        expect.objectContaining({
          params: expect.objectContaining({
            page: 1,
            limit: 10,
          }),
        })
      )
    })
  })

  it('permite crear un zapato exitosamente mediante el modal', async () => {
    // 1. ARRANGE
    const user = userEvent.setup()
    mockInitialLoad([])
    api.post.mockResolvedValueOnce({
      data: {
        id_modelo: 10,
        nombre_modelo: 'Forum Low',
        id_marca: 2,
        id_categoria: 20,
        precio_lista: 75000,
      },
    })

    render(<Zapatos />)
    await screen.findByText('No se encontraron modelos de zapatos con los filtros actuales.')

    // 2. ACT
    // Abrimos modal de creación
    await user.click(screen.getByRole('button', { name: /nuevo zapato/i }))
    expect(screen.getByRole('heading', { name: /nuevo zapato/i })).toBeInTheDocument()

    // Completamos nombre
    const inputModelo = screen.getByPlaceholderText(/Ej: Air Max 90, Ultraboost, Classic.../i)
    await user.type(inputModelo, 'Forum Low')

    // Seleccionamos Marca
    const inputMarca = screen.getByPlaceholderText('Ej: Nike, Adidas...')
    await user.click(inputMarca)
    const optMarca = await screen.findByText('Adidas')
    await user.click(optMarca)

    // Seleccionamos Categoría
    const inputCategoria = screen.getByPlaceholderText('Ej: Running, Urbana...')
    await user.click(inputCategoria)
    const optCategoria = await screen.findByText('Urbana')
    await user.click(optCategoria)

    // Completamos Precio
    const inputPrecio = screen.getByPlaceholderText('0.00')
    await user.type(inputPrecio, '75000')

    // Enviamos formulario
    await user.click(screen.getByRole('button', { name: /guardar zapato/i }))

    // 3. ASSERT
    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith('/zapatos', {
        nombre_modelo: 'Forum Low',
        id_marca: 2,
        id_categoria: 20,
        precio_lista: 75000,
      })
    })

    expect(await screen.findByText(/Zapato "Forum Low" creado exitosamente./i)).toBeInTheDocument()
  })

  it('muestra error de validación si se intenta guardar un zapato con campos incompletos', async () => {
    // 1. ARRANGE
    const user = userEvent.setup()
    mockInitialLoad([])

    render(<Zapatos />)
    await screen.findByText('No se encontraron modelos de zapatos con los filtros actuales.')

    // 2. ACT
    await user.click(screen.getByRole('button', { name: /nuevo zapato/i }))
    await user.click(screen.getByRole('button', { name: /guardar zapato/i }))

    // 3. ASSERT
    expect(api.post).not.toHaveBeenCalled()
    expect(screen.getByText('Faltan completar campos obligatorios')).toBeInTheDocument()
  })

  it('muestra mensaje de error si el servidor rechaza la creación de un zapato', async () => {
    // 1. ARRANGE
    const user = userEvent.setup()
    mockInitialLoad([])
    api.post.mockRejectedValueOnce({
      response: { data: { message: 'El modelo ya existe para esta marca' } },
    })

    render(<Zapatos />)
    await screen.findByText('No se encontraron modelos de zapatos con los filtros actuales.')

    // 2. ACT
    await user.click(screen.getByRole('button', { name: /nuevo zapato/i }))
    await user.type(screen.getByPlaceholderText(/Ej: Air Max 90/i), 'Modelo Duplicado')

    // Seleccionamos marca y categoria
    await user.click(screen.getByPlaceholderText('Ej: Nike, Adidas...'))
    await user.click(await screen.findByText('Nike'))

    await user.click(screen.getByPlaceholderText('Ej: Running, Urbana...'))
    await user.click(await screen.findByText('Running'))

    await user.type(screen.getByPlaceholderText('0.00'), '50000')
    await user.click(screen.getByRole('button', { name: /guardar zapato/i }))

    // 3. ASSERT
    expect(await screen.findByText('El modelo ya existe para esta marca')).toBeInTheDocument()
  })

  it('permite cerrar el modal de creación sin guardar al presionar Cancelar', async () => {
    // 1. ARRANGE
    const user = userEvent.setup()
    mockInitialLoad([])

    render(<Zapatos />)
    await screen.findByText('No se encontraron modelos de zapatos con los filtros actuales.')

    // 2. ACT
    await user.click(screen.getByRole('button', { name: /nuevo zapato/i }))
    expect(screen.getByRole('heading', { name: /nuevo zapato/i })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /cancelar/i }))

    // 3. ASSERT
    expect(screen.queryByRole('heading', { name: /nuevo zapato/i })).not.toBeInTheDocument()
    expect(api.post).not.toHaveBeenCalled()
  })

  it('permite editar un zapato existente y actualiza la fila', async () => {
    // 1. ARRANGE
    const user = userEvent.setup()
    const zapatoOriginal = {
      id_modelo: 1,
      nombre_modelo: 'Pegasus 39',
      id_marca: 1,
      id_categoria: 10,
      precio_lista: 80000,
      activo: true,
      marcas: { id_marca: 1, nombre_marca: 'Nike' },
      categorias: { id_categoria: 10, nombre_categoria: 'Running' },
    }
    mockInitialLoad([zapatoOriginal], { total: 1, lastPage: 1 })
    api.patch.mockResolvedValueOnce({
      data: { ...zapatoOriginal, precio_lista: 95000 },
    })

    render(<Zapatos />)
    expect(await screen.findByText('Pegasus 39')).toBeInTheDocument()

    // 2. ACT
    await user.click(screen.getByRole('button', { name: /editar/i }))
    expect(screen.getByRole('heading', { name: /editar zapato/i })).toBeInTheDocument()

    const inputPrecio = screen.getByPlaceholderText('0.00')
    await user.clear(inputPrecio)
    await user.type(inputPrecio, '95000')
    await user.click(screen.getByRole('button', { name: /actualizar zapato/i }))

    // 3. ASSERT
    await waitFor(() => {
      expect(api.patch).toHaveBeenCalledWith(
        '/zapatos/1',
        expect.objectContaining({
          nombre_modelo: 'Pegasus 39',
          precio_lista: 95000,
        })
      )
    })
    expect(await screen.findByText(/Zapato "Pegasus 39" actualizado exitosamente./i)).toBeInTheDocument()
  })

  it('permite inactivar un zapato activo tras confirmar en el modal', async () => {
    // 1. ARRANGE
    const user = userEvent.setup()
    mockInitialLoad([
      {
        id_modelo: 1,
        nombre_modelo: 'Zapato Activo',
        activo: true,
        precio_lista: 40000,
      },
    ])
    api.patch.mockResolvedValueOnce({ data: { message: 'Inactivado' } })

    render(<Zapatos />)
    expect(await screen.findByText('Zapato Activo')).toBeInTheDocument()

    // 2. ACT
    await user.click(screen.getByRole('button', { name: /inactivar/i }))
    expect(screen.getByText('¿Inactivar zapatos del modelo "Zapato Activo"?')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /sí, inactivar zapatos/i }))

    // 3. ASSERT
    await waitFor(() => {
      expect(api.patch).toHaveBeenCalledWith('/zapatos/1/inactivar')
    })
    expect(await screen.findByText(/Zapato "Zapato Activo" inactivado exitosamente./i)).toBeInTheDocument()
  })

  it('permite reactivar un zapato inactivo tras confirmar en el modal', async () => {
    // 1. ARRANGE
    const user = userEvent.setup()
    mockInitialLoad([
      {
        id_modelo: 2,
        nombre_modelo: 'Zapato Inactivo',
        activo: false,
        precio_lista: 40000,
      },
    ])
    api.patch.mockResolvedValueOnce({ data: { message: 'Reactivado' } })

    render(<Zapatos />)
    expect(await screen.findByText('Zapato Inactivo')).toBeInTheDocument()

    // 2. ACT
    await user.click(screen.getByRole('button', { name: /reactivar/i }))
    expect(screen.getByText('¿Reactivar zapatos del modelo "Zapato Inactivo"?')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /sí, reactivar zapatos/i }))

    // 3. ASSERT
    await waitFor(() => {
      expect(api.patch).toHaveBeenCalledWith('/zapatos/2/activar')
    })
    expect(await screen.findByText(/Zapato "Zapato Inactivo" reactivado exitosamente./i)).toBeInTheDocument()
  })

  it('permite cerrar el modal de confirmación sin ejecutar la acción (Cancelar y Backdrop)', async () => {
    // 1. ARRANGE
    const user = userEvent.setup()
    mockInitialLoad([
      { id_modelo: 1, nombre_modelo: 'Zapato Test', activo: true, precio_lista: 50000 },
    ])

    render(<Zapatos />)
    expect(await screen.findByText('Zapato Test')).toBeInTheDocument()

    // 2. ACT (Cancelar con botón)
    await user.click(screen.getByRole('button', { name: /inactivar/i }))
    expect(screen.getByText('¿Inactivar zapatos del modelo "Zapato Test"?')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /cancelar/i }))

    // 3. ASSERT
    expect(screen.queryByText('¿Inactivar zapatos del modelo "Zapato Test"?')).not.toBeInTheDocument()
    expect(api.patch).not.toHaveBeenCalled()

    // ACT 2 (Cerrar clickeando en el backdrop)
    await user.click(screen.getByRole('button', { name: /inactivar/i }))
    const modalBackdrop = screen.getByText('¿Inactivar zapatos del modelo "Zapato Test"?').closest('.fixed')
    await user.click(modalBackdrop)

    // ASSERT 2
    expect(screen.queryByText('¿Inactivar zapatos del modelo "Zapato Test"?')).not.toBeInTheDocument()
  })

  it('muestra toast de error si falla la inactivación o reactivación', async () => {
    // 1. ARRANGE
    const user = userEvent.setup()
    mockInitialLoad([
      { id_modelo: 1, nombre_modelo: 'Zapato Falla', activo: true, precio_lista: 50000 },
    ])
    api.patch.mockRejectedValueOnce({
      response: { data: { message: 'No se pudo inactivar el zapato en el servidor' } },
    })

    render(<Zapatos />)
    expect(await screen.findByText('Zapato Falla')).toBeInTheDocument()

    // 2. ACT
    await user.click(screen.getByRole('button', { name: /inactivar/i }))
    await user.click(screen.getByRole('button', { name: /sí, inactivar zapatos/i }))

    // 3. ASSERT
    expect(
      await screen.findByText('No se pudo inactivar el zapato en el servidor')
    ).toBeInTheDocument()
  })

  it('permite ejecutar un ajuste masivo de precios exitosamente desde el modal', async () => {
    // 1. ARRANGE
    const user = userEvent.setup()
    mockInitialLoad([
      { id_modelo: 1, nombre_modelo: 'Zapato 1', activo: true, precio_lista: 50000 },
    ])
    api.patch.mockResolvedValueOnce({
      data: {
        message: 'Ajuste completado',
        zapatosModificados: 5,
      },
    })

    render(<Zapatos />)
    expect(await screen.findByText('Zapato 1')).toBeInTheDocument()

    // 2. ACT
    // Abrimos el modal de ajuste masivo
    await user.click(screen.getByRole('button', { name: /ajuste masivo de precios/i }))
    expect(screen.getByRole('heading', { name: /ajuste masivo de precios/i })).toBeInTheDocument()

    // Completamos 15% de aumento
    const inputPorcentaje = screen.getByPlaceholderText(/Ej: 15/i)
    await user.type(inputPorcentaje, '15')

    await user.click(screen.getByRole('button', { name: /aplicar ajuste/i }))

    // 3. ASSERT
    await waitFor(() => {
      expect(api.patch).toHaveBeenCalledWith('/zapatos/ajustar-precios', {
        porcentaje: 15,
      })
    })

    expect(await screen.findByText(/Ajuste completado. Zapatos actualizados: 5./i)).toBeInTheDocument()
  })

  it('muestra error en ajuste masivo si el porcentaje es 0 o está vacío', async () => {
    // 1. ARRANGE
    const user = userEvent.setup()
    mockInitialLoad([])

    render(<Zapatos />)
    await screen.findByText('No se encontraron modelos de zapatos con los filtros actuales.')

    // 2. ACT
    await user.click(screen.getByRole('button', { name: /ajuste masivo de precios/i }))
    await user.click(screen.getByRole('button', { name: /aplicar ajuste/i }))

    // 3. ASSERT
    expect(api.patch).not.toHaveBeenCalled()
    expect(screen.getByText('Faltan completar campos obligatorios')).toBeInTheDocument()
  })

  it('muestra error del servidor si falla el ajuste masivo de precios', async () => {
    // 1. ARRANGE
    const user = userEvent.setup()
    mockInitialLoad([])
    api.patch.mockRejectedValueOnce({
      response: { data: { message: 'El rango de precios seleccionado no tiene modelos' } },
    })

    render(<Zapatos />)
    await screen.findByText('No se encontraron modelos de zapatos con los filtros actuales.')

    // 2. ACT
    await user.click(screen.getByRole('button', { name: /ajuste masivo de precios/i }))
    await user.type(screen.getByPlaceholderText(/Ej: 15/i), '20')
    await user.click(screen.getByRole('button', { name: /aplicar ajuste/i }))

    // 3. ASSERT
    expect(
      await screen.findByText('El rango de precios seleccionado no tiene modelos')
    ).toBeInTheDocument()
  })

  it('permite cerrar el modal de ajuste masivo sin aplicar cambios', async () => {
    // 1. ARRANGE
    const user = userEvent.setup()
    mockInitialLoad([])

    render(<Zapatos />)
    await screen.findByText('No se encontraron modelos de zapatos con los filtros actuales.')

    // 2. ACT
    await user.click(screen.getByRole('button', { name: /ajuste masivo de precios/i }))
    expect(screen.getByRole('heading', { name: /ajuste masivo de precios/i })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /cancelar/i }))

    // 3. ASSERT
    expect(screen.queryByRole('heading', { name: /ajuste masivo de precios/i })).not.toBeInTheDocument()
    expect(api.patch).not.toHaveBeenCalled()
  })

  it('permite cerrar el toast de notificación presionando la cruz', async () => {
    // 1. ARRANGE
    const user = userEvent.setup()
    mockInitialLoad([
      { id_modelo: 1, nombre_modelo: 'Zapato Activo', activo: true, precio_lista: 50000 },
    ])
    api.patch.mockResolvedValueOnce({ data: { message: 'Ok' } })

    render(<Zapatos />)
    expect(await screen.findByText('Zapato Activo')).toBeInTheDocument()

    // Inactivamos para generar el toast
    await user.click(screen.getByRole('button', { name: /inactivar/i }))
    await user.click(screen.getByRole('button', { name: /sí, inactivar zapatos/i }))

    expect(await screen.findByText(/Zapato "Zapato Activo" inactivado exitosamente./i)).toBeInTheDocument()

    // 2. ACT
    const closeToastButton = screen.getByRole('button', { name: /cerrar notificación/i })
    await user.click(closeToastButton)

    // 3. ASSERT
    expect(screen.queryByText(/Zapato "Zapato Activo" inactivado exitosamente./i)).not.toBeInTheDocument()
  })

  it('permite cambiar de página y límite con el componente de paginación', async () => {
    // 1. ARRANGE
    const user = userEvent.setup()
    mockInitialLoad(
      [{ id_modelo: 1, nombre_modelo: 'Zapato P1', activo: true, precio_lista: 40000 }],
      { total: 25, lastPage: 3 }
    )

    render(<Zapatos />)
    expect(await screen.findByText('Zapato P1')).toBeInTheDocument()

    // 2. ACT
    // Avanzamos de página
    await user.click(screen.getByRole('button', { name: /siguiente/i }))

    // 3. ASSERT
    await waitFor(() => {
      expect(api.get).toHaveBeenCalledWith(
        '/zapatos',
        expect.objectContaining({
          params: expect.objectContaining({ page: 2 }),
        })
      )
    })

    // ACT 2: Cambiamos límite a 20
    const selectLimit = screen.getByDisplayValue('10')
    await user.selectOptions(selectLimit, '20')

    // ASSERT 2: Vuelve a consultar con limit=20 y page=1
    await waitFor(() => {
      expect(api.get).toHaveBeenCalledWith(
        '/zapatos',
        expect.objectContaining({
          params: expect.objectContaining({ limit: 20, page: 1 }),
        })
      )
    })
  })

  it('aplica filtros combinados de marca, categoría, activos y precio máximo', async () => {
    // 1. ARRANGE
    const user = userEvent.setup()
    mockInitialLoad([
      { id_modelo: 1, nombre_modelo: 'Zapato Filtrado', activo: true, precio_lista: 70000 },
    ])

    render(<Zapatos />)
    expect(await screen.findByText('Zapato Filtrado')).toBeInTheDocument()

    // 2. ACT
    // Filtro por marca con autocompletado
    const inputMarca = screen.getByPlaceholderText('Ej: Nike, Puma...')
    await user.click(inputMarca)
    await user.click(await screen.findByText('Nike'))

    // Filtro por categoría con autocompletado
    const inputCat = screen.getByPlaceholderText('Ej: Running, Casual...')
    await user.click(inputCat)
    await user.click(await screen.findByText('Running'))

    // Filtro de estado Activos
    const selectEstado = screen.getByLabelText(/Estado/i)
    await user.selectOptions(selectEstado, 'true')

    // Filtro de precio máximo
    const inputPrecioMax = screen.getByPlaceholderText('Sin límite')
    await user.type(inputPrecioMax, '100000')

    await user.click(screen.getByRole('button', { name: /^Buscar$/i }))

    // 3. ASSERT
    await waitFor(() => {
      expect(api.get).toHaveBeenCalledWith(
        '/zapatos',
        expect.objectContaining({
          params: expect.objectContaining({
            marca: 'Nike',
            categoria: 'Running',
            activo: true,
            precioMax: 100000,
          }),
        })
      )
    })
  })

  it('ejecuta ajuste masivo con filtros de marca, categoría y rango de precios', async () => {
    // 1. ARRANGE
    const user = userEvent.setup()
    mockInitialLoad([
      { id_modelo: 1, nombre_modelo: 'Zapato 1', activo: true, precio_lista: 50000 },
    ])
    api.patch.mockResolvedValueOnce({
      data: { message: 'Ajuste completado', zapatosModificados: 3 },
    })

    render(<Zapatos />)
    expect(await screen.findByText('Zapato 1')).toBeInTheDocument()

    // 2. ACT
    await user.click(screen.getByRole('button', { name: /ajuste masivo de precios/i }))
    await user.type(screen.getByPlaceholderText(/Ej: 15/i), '10')

    // Seleccionamos marca y categoría en el modal de ajuste
    await user.click(screen.getByPlaceholderText('Todas las marcas...'))
    await user.click(await screen.findByText('Adidas'))

    await user.click(screen.getByPlaceholderText('Todas las categorías...'))
    await user.click(await screen.findByText('Urbana'))

    // Rango de precio
    await user.type(screen.getByPlaceholderText('0'), '20000')
    await user.type(screen.getByPlaceholderText('Sin tope'), '80000')

    await user.click(screen.getByRole('button', { name: /aplicar ajuste/i }))

    // 3. ASSERT
    await waitFor(() => {
      expect(api.patch).toHaveBeenCalledWith('/zapatos/ajustar-precios', {
        porcentaje: 10,
        id_marca: 2,
        id_categoria: 20,
        precioMin: 20000,
        precioMax: 80000,
      })
    })
  })

  it('rechaza porcentaje 0 en el modal de ajuste masivo', async () => {
    // 1. ARRANGE
    const user = userEvent.setup()
    mockInitialLoad([])

    render(<Zapatos />)
    await screen.findByText('No se encontraron modelos de zapatos con los filtros actuales.')

    // 2. ACT
    await user.click(screen.getByRole('button', { name: /ajuste masivo de precios/i }))
    await user.type(screen.getByPlaceholderText(/Ej: 15/i), '0')
    await user.click(screen.getByRole('button', { name: /aplicar ajuste/i }))

    // 3. ASSERT
    expect(
      await screen.findByText('El porcentaje no puede ser 0% (no generaría ningún cambio).')
    ).toBeInTheDocument()
  })

  it('muestra toast de error si falla la reactivación de un zapato', async () => {
    // 1. ARRANGE
    const user = userEvent.setup()
    mockInitialLoad([
      { id_modelo: 2, nombre_modelo: 'Zapato Inactivo', activo: false, precio_lista: 40000 },
    ])
    api.patch.mockRejectedValueOnce({
      response: { data: { message: 'Error del servidor al reactivar zapato' } },
    })

    render(<Zapatos />)
    expect(await screen.findByText('Zapato Inactivo')).toBeInTheDocument()

    // 2. ACT
    await user.click(screen.getByRole('button', { name: /reactivar/i }))
    await user.click(screen.getByRole('button', { name: /sí, reactivar zapatos/i }))

    // 3. ASSERT
    expect(
      await screen.findByText('Error del servidor al reactivar zapato')
    ).toBeInTheDocument()
  })

  it('recarga marcas y categorías auxiliares al abrir el modal si no estaban cargadas', async () => {
    // 1. ARRANGE
    const user = userEvent.setup()
    api.get.mockImplementation((url) => {
      if (url.includes('/marcas') || url.includes('/categorias')) {
        return Promise.resolve({ data: [] })
      }
      return Promise.resolve({ data: { data: [], meta: { total: 0 } } })
    })

    render(<Zapatos />)
    await screen.findByText('No se encontraron modelos de zapatos con los filtros actuales.')

    // 2. ACT
    await user.click(screen.getByRole('button', { name: /nuevo zapato/i }))

    // 3. ASSERT
    expect(api.get).toHaveBeenCalledWith('/marcas?limit=100')
    expect(api.get).toHaveBeenCalledWith('/categorias?limit=100')
  })

  it('permite deseleccionar la marca en el filtro mediante la opción opcional', async () => {
    // 1. ARRANGE
    const user = userEvent.setup()
    mockInitialLoad([])

    render(<Zapatos />)
    await screen.findByText('No se encontraron modelos de zapatos con los filtros actuales.')

    // 2. ACT
    const inputMarca = screen.getByPlaceholderText('Ej: Nike, Puma...')
    await user.click(inputMarca)
    await user.click(await screen.findByText('Nike'))

    await user.click(inputMarca)
    const optTodas = await screen.findByText('- Todas las marcas -')
    await user.click(optTodas)

    // 3. ASSERT
    expect(inputMarca).toHaveValue('')
  })

  it('permite tipear, limpiar y cerrar con Escape en el buscador predictivo', async () => {
    // 1. ARRANGE
    const user = userEvent.setup()
    mockInitialLoad([])

    render(<Zapatos />)
    await screen.findByText('No se encontraron modelos de zapatos con los filtros actuales.')

    // 2. ACT (Tipear en el autocompletado y abrir sugerencias)
    const inputMarca = screen.getByPlaceholderText('Ej: Nike, Puma...')
    await user.type(inputMarca, 'Ni')

    // Click en la flecha de desplegar
    const toggleButtons = screen.getAllByTitle('Ver sugerencias')
    await user.click(toggleButtons[0])

    // Presionar Escape para cerrar el menú
    await user.keyboard('{Escape}')

    // Click en botón Limpiar (X)
    const clearButton = screen.getByTitle('Limpiar')
    await user.click(clearButton)

    // 3. ASSERT
    expect(inputMarca).toHaveValue('')
  })

  it('muestra mensaje de error si falla una consulta posterior de filtrado en fetchZapatos', async () => {
    // 1. ARRANGE
    const user = userEvent.setup()
    mockInitialLoad([
      { id_modelo: 1, nombre_modelo: 'Zapato Test', activo: true, precio_lista: 50000 },
    ])

    render(<Zapatos />)
    expect(await screen.findByText('Zapato Test')).toBeInTheDocument()

    // 2. ACT
    // Simulamos fallo en la búsqueda
    api.get.mockRejectedValueOnce({
      response: { data: { message: 'Fallo al consultar zapatos filtrados' } },
    })

    await user.click(screen.getByRole('button', { name: /^Buscar$/i }))

    // 3. ASSERT
    expect(
      await screen.findByText('Fallo al consultar zapatos filtrados')
    ).toBeInTheDocument()
  })

  it('ejecuta los manejadores de validación HTML personalizada en los inputs de precios', async () => {
    // 1. ARRANGE
    const user = userEvent.setup()
    mockInitialLoad([])
    render(<Zapatos />)
    await screen.findByText('No se encontraron modelos de zapatos con los filtros actuales.')

    const triggerInvalid = (el, validity) => {
      Object.defineProperty(el, 'validity', { value: validity, configurable: true })
      fireEvent.invalid(el)
    }

    // 2. ACT & ASSERT
    // Inputs del filtro
    const inputMin = screen.getByPlaceholderText('$ 0.00')
    triggerInvalid(inputMin, { rangeUnderflow: true })
    triggerInvalid(inputMin, { badInput: true })
    triggerInvalid(inputMin, {})
    fireEvent.input(inputMin)

    const inputMax = screen.getByPlaceholderText('Sin límite')
    triggerInvalid(inputMax, { rangeUnderflow: true })
    triggerInvalid(inputMax, { badInput: true })
    triggerInvalid(inputMax, {})
    fireEvent.input(inputMax)

    // Modal Crear Zapato
    await user.click(screen.getByRole('button', { name: /nuevo zapato/i }))
    const inputPrecio = screen.getByPlaceholderText('0.00')
    triggerInvalid(inputPrecio, { rangeUnderflow: true })
    triggerInvalid(inputPrecio, { valueMissing: true })
    triggerInvalid(inputPrecio, { badInput: true })
    triggerInvalid(inputPrecio, {})
    fireEvent.input(inputPrecio)
    await user.click(screen.getByRole('button', { name: /cancelar/i }))

    // Modal Ajuste Masivo
    await user.click(screen.getByRole('button', { name: /ajuste masivo de precios/i }))
    const ajusteMin = screen.getByPlaceholderText('0')
    triggerInvalid(ajusteMin, { rangeUnderflow: true })
    triggerInvalid(ajusteMin, {})
    fireEvent.input(ajusteMin)

    const ajusteMax = screen.getByPlaceholderText('Sin tope')
    triggerInvalid(ajusteMax, { rangeUnderflow: true })
    triggerInvalid(ajusteMax, {})
    fireEvent.input(ajusteMax)
  })

  it('desvincula el ID si el usuario modifica el texto de una marca que ya tenía ID en edición', async () => {
    // 1. ARRANGE
    const user = userEvent.setup()
    const zapato = {
      id_modelo: 1,
      nombre_modelo: 'Zapato Con Marca',
      id_marca: 1,
      id_categoria: 10,
      precio_lista: 50000,
      activo: true,
      marcas: { id_marca: 1, nombre_marca: 'Nike' },
      categorias: { id_categoria: 10, nombre_categoria: 'Running' },
    }
    mockInitialLoad([zapato], { total: 1, lastPage: 1 })

    render(<Zapatos />)
    expect(await screen.findByText('Zapato Con Marca')).toBeInTheDocument()

    // 2. ACT
    // Abrimos modal de edición y modificamos el texto de la marca seleccionada
    await user.click(screen.getByRole('button', { name: /editar/i }))
    const inputMarca = screen.getByPlaceholderText('Ej: Nike, Adidas...')
    await user.type(inputMarca, ' extra')

    // 3. ASSERT
    expect(inputMarca).toHaveValue('Nike extra')
  })
})
