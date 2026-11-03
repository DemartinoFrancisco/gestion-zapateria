import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, fireEvent } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import Zapatos from './Zapatos'
import api from '../api/axiosConfig'

/**
 * la tarea de esta página es:
 * Administrar el catálogo de modelos de zapatos:
 * - Listar zapatos con marca, categoría, precio formateado y estado activo/inactivo.
 * - Filtros avanzados server-side por modelo, marca, categoría, estado y rango de precios.
 * - Crear nuevos modelos y editar existentes mediante modales accesibles con validaciones.
 * - Inactivar, reactivar y eliminar físicamente (solo los modelos sin talles) modelos con modal de confirmación.
 * - Ajuste masivo de precios porcentual con filtros opcionales y validación de rango.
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

  // Helper reutilizable para simular los endpoints del backend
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

    render(<Zapatos />)

    expect(screen.getByText(/Cargando catálogo de zapatos.../i)).toBeInTheDocument()

    expect(await screen.findByText('Air Zoom Pegasus')).toBeInTheDocument()
    expect(screen.getByText('Superstar')).toBeInTheDocument()
    expect(screen.getByText('Nike')).toBeInTheDocument()
    expect(screen.getByText('Running')).toBeInTheDocument()
    expect(screen.getByText('Activo')).toBeInTheDocument()
    expect(screen.getByText('Inactivo')).toBeInTheDocument()
  })

  it('muestra mensaje cuando no hay zapatos registrados', async () => {
    mockInitialLoad([], { total: 0, lastPage: 1 })

    render(<Zapatos />)

    expect(
      await screen.findByText('No se encontraron modelos de zapatos con los filtros actuales.')
    ).toBeInTheDocument()
  })

  it('muestra mensaje de error y permite reintentar si la API falla', async () => {
    const user = userEvent.setup()
    api.get.mockRejectedValueOnce(new Error('Network error'))

    render(<Zapatos />)

    expect(
      await screen.findByText('No se pudo conectar con el servidor para obtener los zapatos.')
    ).toBeInTheDocument()

    mockInitialLoad([
      {
        id_modelo: 1,
        nombre_modelo: 'Air Force 1',
        precio_lista: 90000,
        activo: true,
      },
    ])
    await user.click(screen.getByRole('button', { name: /reintentar/i }))

    expect(await screen.findByText('Air Force 1')).toBeInTheDocument()
  })

  it('aplica filtros avanzados de búsqueda y permite restablecerlos', async () => {
    const user = userEvent.setup()
    mockInitialLoad([
      { id_modelo: 1, nombre_modelo: 'Zapato 1', activo: true, precio_lista: 50000 },
    ])

    render(<Zapatos />)
    expect(await screen.findByText('Zapato 1')).toBeInTheDocument()

    const selectEstado = screen.getByLabelText(/Estado/i)
    await user.selectOptions(selectEstado, 'false')

    const inputPrecioMin = screen.getByPlaceholderText('$ 0.00')
    await user.type(inputPrecioMin, '30000')

    await user.click(screen.getByRole('button', { name: /^Buscar$/i }))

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

    await user.click(screen.getByRole('button', { name: /limpiar filtros/i }))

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

    await user.click(screen.getByRole('button', { name: /nuevo zapato/i }))
    expect(screen.getByRole('heading', { name: /nuevo zapato/i })).toBeInTheDocument()

    const inputModelo = screen.getByPlaceholderText(/Ej: Air Max 90, Ultraboost, Classic.../i)
    await user.type(inputModelo, 'Forum Low')

    const inputMarca = screen.getByPlaceholderText('Ej: Nike, Adidas...')
    await user.click(inputMarca)
    const optMarca = await screen.findByText('Adidas')
    await user.click(optMarca)

    const inputCategoria = screen.getByPlaceholderText('Ej: Running, Urbana...')
    await user.click(inputCategoria)
    const optCategoria = await screen.findByText('Urbana')
    await user.click(optCategoria)

    const inputPrecio = screen.getByPlaceholderText('0.00')
    await user.type(inputPrecio, '75000')

    await user.click(screen.getByRole('button', { name: /guardar zapato/i }))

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
    const user = userEvent.setup()
    mockInitialLoad([])

    render(<Zapatos />)
    await screen.findByText('No se encontraron modelos de zapatos con los filtros actuales.')

    await user.click(screen.getByRole('button', { name: /nuevo zapato/i }))
    await user.click(screen.getByRole('button', { name: /guardar zapato/i }))

    expect(api.post).not.toHaveBeenCalled()
    expect(screen.getByText('Faltan completar campos obligatorios')).toBeInTheDocument()
  })

  it('muestra mensaje de error si el servidor rechaza la creación de un zapato', async () => {
    const user = userEvent.setup()
    mockInitialLoad([])
    api.post.mockRejectedValueOnce({
      response: { data: { message: 'El modelo ya existe para esta marca' } },
    })

    render(<Zapatos />)
    await screen.findByText('No se encontraron modelos de zapatos con los filtros actuales.')

    await user.click(screen.getByRole('button', { name: /nuevo zapato/i }))
    await user.type(screen.getByPlaceholderText(/Ej: Air Max 90/i), 'Modelo Duplicado')

    await user.click(screen.getByPlaceholderText('Ej: Nike, Adidas...'))
    await user.click(await screen.findByText('Nike'))

    await user.click(screen.getByPlaceholderText('Ej: Running, Urbana...'))
    await user.click(await screen.findByText('Running'))

    await user.type(screen.getByPlaceholderText('0.00'), '50000')
    await user.click(screen.getByRole('button', { name: /guardar zapato/i }))

    expect(await screen.findByText('El modelo ya existe para esta marca')).toBeInTheDocument()
  })

  it('permite cerrar el modal de creación sin guardar al presionar Cancelar o Escape', async () => {
    const user = userEvent.setup()
    mockInitialLoad([])

    render(<Zapatos />)
    await screen.findByText('No se encontraron modelos de zapatos con los filtros actuales.')

    await user.click(screen.getByRole('button', { name: /nuevo zapato/i }))
    expect(screen.getByRole('dialog')).toHaveAttribute('aria-modal', 'true')

    await user.click(screen.getByRole('button', { name: /cancelar/i }))
    expect(screen.queryByRole('heading', { name: /nuevo zapato/i })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /nuevo zapato/i }))
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('heading', { name: /nuevo zapato/i })).not.toBeInTheDocument()
    expect(api.post).not.toHaveBeenCalled()
  })

  it('permite editar un zapato existente y actualiza la fila', async () => {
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

    await user.click(screen.getByRole('button', { name: /editar/i }))
    expect(screen.getByRole('heading', { name: /editar zapato/i })).toBeInTheDocument()

    const inputPrecio = screen.getByPlaceholderText('0.00')
    await user.clear(inputPrecio)
    await user.type(inputPrecio, '95000')
    await user.click(screen.getByRole('button', { name: /actualizar zapato/i }))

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

    await user.click(screen.getByRole('button', { name: /inactivar/i }))
    expect(screen.getByText('¿Inactivar zapatos del modelo "Zapato Activo"?')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /sí, inactivar zapatos/i }))

    await waitFor(() => {
      expect(api.patch).toHaveBeenCalledWith('/zapatos/1/inactivar')
    })
    expect(await screen.findByText(/Zapato "Zapato Activo" inactivado exitosamente./i)).toBeInTheDocument()
  })

  it('permite reactivar un zapato inactivo tras confirmar en el modal', async () => {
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

    await user.click(screen.getByRole('button', { name: /reactivar/i }))
    expect(screen.getByText('¿Reactivar zapatos del modelo "Zapato Inactivo"?')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /sí, reactivar zapatos/i }))

    await waitFor(() => {
      expect(api.patch).toHaveBeenCalledWith('/zapatos/2/activar')
    })
    expect(await screen.findByText(/Zapato "Zapato Inactivo" reactivado exitosamente./i)).toBeInTheDocument()
  })

  it('permite eliminar físicamente un zapato sin talles y muestra error 409 si tiene talles', async () => {
    const user = userEvent.setup()
    mockInitialLoad([
      {
        id_modelo: 5,
        nombre_modelo: 'Zapato Sin Talles',
        activo: true,
        precio_lista: 40000,
      },
    ])
    api.delete.mockResolvedValueOnce({ data: { message: 'Eliminado' } })

    render(<Zapatos />)
    expect(await screen.findByText('Zapato Sin Talles')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /^eliminar$/i }))
    expect(
      screen.getByText('¿Eliminar físicamente el modelo "Zapato Sin Talles"?')
    ).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /sí, eliminar modelo/i }))

    await waitFor(() => {
      expect(api.delete).toHaveBeenCalledWith('/zapatos/5')
    })
    expect(
      await screen.findByText(/Zapato "Zapato Sin Talles" eliminado físicamente./i)
    ).toBeInTheDocument()

    // Caso 409 Conflict cuando el modelo tiene talles registrados
    api.delete.mockRejectedValueOnce({
      response: {
        status: 409,
        data: {
          message:
            'No se puede eliminar físicamente el zapato porque posee 2 talles registrados en inventario.',
        },
      },
    })

    await user.click(screen.getByRole('button', { name: /^eliminar$/i }))
    await user.click(screen.getByRole('button', { name: /sí, eliminar modelo/i }))

    expect(
      await screen.findByText(
        'No se puede eliminar físicamente el zapato porque posee 2 talles registrados en inventario.'
      )
    ).toBeInTheDocument()
  })

  it('permite cerrar el modal de confirmación sin ejecutar la acción (Cancelar y Backdrop)', async () => {
    const user = userEvent.setup()
    mockInitialLoad([
      { id_modelo: 1, nombre_modelo: 'Zapato Test', activo: true, precio_lista: 50000 },
    ])

    render(<Zapatos />)
    expect(await screen.findByText('Zapato Test')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /inactivar/i }))
    expect(screen.getByText('¿Inactivar zapatos del modelo "Zapato Test"?')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /cancelar/i }))

    expect(screen.queryByText('¿Inactivar zapatos del modelo "Zapato Test"?')).not.toBeInTheDocument()
    expect(api.patch).not.toHaveBeenCalled()

    await user.click(screen.getByRole('button', { name: /inactivar/i }))
    const modalBackdrop = screen.getByText('¿Inactivar zapatos del modelo "Zapato Test"?').closest('.fixed')
    await user.click(modalBackdrop)

    expect(screen.queryByText('¿Inactivar zapatos del modelo "Zapato Test"?')).not.toBeInTheDocument()
  })

  it('muestra toast de error si falla la inactivación o reactivación', async () => {
    const user = userEvent.setup()
    mockInitialLoad([
      { id_modelo: 1, nombre_modelo: 'Zapato Falla', activo: true, precio_lista: 50000 },
    ])
    api.patch.mockRejectedValueOnce({
      response: { data: { message: 'No se pudo inactivar el zapato en el servidor' } },
    })

    render(<Zapatos />)
    expect(await screen.findByText('Zapato Falla')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /inactivar/i }))
    await user.click(screen.getByRole('button', { name: /sí, inactivar zapatos/i }))

    expect(
      await screen.findByText('No se pudo inactivar el zapato en el servidor')
    ).toBeInTheDocument()
  })

  it('permite ejecutar un ajuste masivo de precios exitosamente desde el modal', async () => {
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

    await user.click(screen.getByRole('button', { name: /ajuste masivo de precios/i }))
    expect(screen.getByRole('heading', { name: /ajuste masivo de precios/i })).toBeInTheDocument()

    const inputPorcentaje = screen.getByPlaceholderText(/Ej: 15/i)
    await user.type(inputPorcentaje, '15')

    await user.click(screen.getByRole('button', { name: /aplicar ajuste/i }))

    await waitFor(() => {
      expect(api.patch).toHaveBeenCalledWith('/zapatos/ajustar-precios', {
        porcentaje: 15,
      })
    })

    expect(await screen.findByText(/Ajuste completado. Zapatos actualizados: 5./i)).toBeInTheDocument()
  })

  it('valida que precioMin no sea mayor a precioMax en el buscador y en el ajuste masivo', async () => {
    const user = userEvent.setup()
    mockInitialLoad([
      { id_modelo: 1, nombre_modelo: 'Zapato Rango', activo: true, precio_lista: 50000 },
    ])

    render(<Zapatos />)
    expect(await screen.findByText('Zapato Rango')).toBeInTheDocument()

    // 1. En barra de filtros
    await user.type(screen.getByPlaceholderText('$ 0.00'), '80000')
    await user.type(screen.getByPlaceholderText('Sin límite'), '40000')
    await user.click(screen.getByRole('button', { name: /^Buscar$/i }))

    expect(
      screen.getByText('El precio mínimo no puede ser mayor al precio máximo.')
    ).toBeInTheDocument()

    // 2. En modal de ajuste masivo
    await user.click(screen.getByRole('button', { name: /ajuste masivo de precios/i }))
    await user.type(screen.getByPlaceholderText(/Ej: 15/i), '10')
    await user.type(screen.getByPlaceholderText('0'), '90000')
    await user.type(screen.getByPlaceholderText('Sin tope'), '30000')
    await user.click(screen.getByRole('button', { name: /aplicar ajuste/i }))

    expect(api.patch).not.toHaveBeenCalled()
    expect(
      screen.getAllByText('El precio mínimo no puede ser mayor al precio máximo.').length
    ).toBeGreaterThanOrEqual(1)
  })

  it('muestra error en ajuste masivo si el porcentaje es 0 o está vacío', async () => {
    const user = userEvent.setup()
    mockInitialLoad([])

    render(<Zapatos />)
    await screen.findByText('No se encontraron modelos de zapatos con los filtros actuales.')

    await user.click(screen.getByRole('button', { name: /ajuste masivo de precios/i }))
    await user.click(screen.getByRole('button', { name: /aplicar ajuste/i }))

    expect(api.patch).not.toHaveBeenCalled()
    expect(screen.getByText('Faltan completar campos obligatorios')).toBeInTheDocument()
  })

  it('muestra error del servidor si falla el ajuste masivo de precios', async () => {
    const user = userEvent.setup()
    mockInitialLoad([])
    api.patch.mockRejectedValueOnce({
      response: { data: { message: 'El rango de precios seleccionado no tiene modelos' } },
    })

    render(<Zapatos />)
    await screen.findByText('No se encontraron modelos de zapatos con los filtros actuales.')

    await user.click(screen.getByRole('button', { name: /ajuste masivo de precios/i }))
    await user.type(screen.getByPlaceholderText(/Ej: 15/i), '20')
    await user.click(screen.getByRole('button', { name: /aplicar ajuste/i }))

    expect(
      await screen.findByText('El rango de precios seleccionado no tiene modelos')
    ).toBeInTheDocument()
  })

  it('permite cerrar el modal de ajuste masivo sin aplicar cambios', async () => {
    const user = userEvent.setup()
    mockInitialLoad([])

    render(<Zapatos />)
    await screen.findByText('No se encontraron modelos de zapatos con los filtros actuales.')

    await user.click(screen.getByRole('button', { name: /ajuste masivo de precios/i }))
    expect(screen.getByRole('heading', { name: /ajuste masivo de precios/i })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /cancelar/i }))

    expect(screen.queryByRole('heading', { name: /ajuste masivo de precios/i })).not.toBeInTheDocument()
    expect(api.patch).not.toHaveBeenCalled()
  })

  it('permite cerrar el toast de notificación presionando la cruz', async () => {
    const user = userEvent.setup()
    mockInitialLoad([
      { id_modelo: 1, nombre_modelo: 'Zapato Activo', activo: true, precio_lista: 50000 },
    ])
    api.patch.mockResolvedValueOnce({ data: { message: 'Ok' } })

    render(<Zapatos />)
    expect(await screen.findByText('Zapato Activo')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /inactivar/i }))
    await user.click(screen.getByRole('button', { name: /sí, inactivar zapatos/i }))

    expect(await screen.findByText(/Zapato "Zapato Activo" inactivado exitosamente./i)).toBeInTheDocument()

    const closeToastButton = screen.getByRole('button', { name: /cerrar notificación/i })
    await user.click(closeToastButton)

    expect(screen.queryByText(/Zapato "Zapato Activo" inactivado exitosamente./i)).not.toBeInTheDocument()
  })

  it('permite cambiar de página y límite con el componente de paginación', async () => {
    const user = userEvent.setup()
    mockInitialLoad(
      [{ id_modelo: 1, nombre_modelo: 'Zapato P1', activo: true, precio_lista: 40000 }],
      { total: 25, lastPage: 3 }
    )

    render(<Zapatos />)
    expect(await screen.findByText('Zapato P1')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /siguiente/i }))

    await waitFor(() => {
      expect(api.get).toHaveBeenCalledWith(
        '/zapatos',
        expect.objectContaining({
          params: expect.objectContaining({ page: 2 }),
        })
      )
    })

    const selectLimit = screen.getByDisplayValue('10')
    await user.selectOptions(selectLimit, '20')

    await waitFor(() => {
      expect(api.get).toHaveBeenCalledWith(
        '/zapatos',
        expect.objectContaining({
          params: expect.objectContaining({ limit: 20, page: 1 }),
        })
      )
    })
  })

  it('aplica filtros combinados en embudo (Marca/Categoría -> Modelo con 3 sugerencias en vivo), estado y precio máximo', async () => {
    const user = userEvent.setup()
    mockInitialLoad([
      {
        id_modelo: 1,
        nombre_modelo: 'Pegasus 40',
        activo: true,
        precio_lista: 70000,
        marcas: { id_marca: 1, nombre_marca: 'Nike' },
      },
      {
        id_modelo: 2,
        nombre_modelo: 'Vaporfly 3',
        activo: true,
        precio_lista: 95000,
        marcas: { id_marca: 1, nombre_marca: 'Nike' },
      },
      {
        id_modelo: 3,
        nombre_modelo: 'Invincible 3',
        activo: true,
        precio_lista: 88000,
        marcas: { id_marca: 1, nombre_marca: 'Nike' },
      },
      {
        id_modelo: 4,
        nombre_modelo: 'Vomero 17',
        activo: true,
        precio_lista: 82000,
        marcas: { id_marca: 1, nombre_marca: 'Nike' },
      },
    ])

    render(<Zapatos />)
    expect(await screen.findByText('Pegasus 40')).toBeInTheDocument()

    // Antes de elegir Marca o Categoría, el campo Modelo está bloqueado (embudo)
    const inputModeloDisabled = screen.getByPlaceholderText('Elegí primero una marca o categoría...')
    expect(inputModeloDisabled).toBeDisabled()

    // 1° Filtro por marca con autocompletado (desbloquea Modelo)
    const inputMarca = screen.getByPlaceholderText('Ej: Nike, Puma...')
    await user.click(inputMarca)
    await user.click(await screen.findByRole('option', { name: /Nike/i }))

    // 2° Filtro por categoría con autocompletado
    const inputCat = screen.getByPlaceholderText('Ej: Running, Casual...')
    await user.click(inputCat)
    await user.click(await screen.findByRole('option', { name: /Running/i }))

    // 3° Ahora Modelo está habilitado y muestra hasta 3 resultados en vivo al abrir/tipear
    const inputModelo = screen.getByPlaceholderText('Ej: Pegasus, Superstar...')
    expect(inputModelo).not.toBeDisabled()
    await user.click(inputModelo)

    const optPegasus = await screen.findByRole('option', { name: /Pegasus 40/i })
    expect(optPegasus).toBeInTheDocument()
    expect(screen.getByRole('option', { name: /Vaporfly 3/i })).toBeInTheDocument()
    expect(screen.getByRole('option', { name: /Invincible 3/i })).toBeInTheDocument()
    expect(screen.queryByRole('option', { name: /Vomero 17/i })).not.toBeInTheDocument()

    await user.click(optPegasus)
    expect(inputModelo).toHaveValue('Pegasus 40')

    const selectEstado = screen.getByLabelText(/Estado/i)
    await user.selectOptions(selectEstado, 'true')

    const inputPrecioMax = screen.getByPlaceholderText('Sin límite')
    await user.type(inputPrecioMax, '100000')

    await user.click(screen.getByRole('button', { name: /^Buscar$/i }))

    await waitFor(() => {
      expect(api.get).toHaveBeenCalledWith(
        '/zapatos',
        expect.objectContaining({
          params: expect.objectContaining({
            search: 'Pegasus 40',
            id_marca: 1,
            id_categoria: 10,
            activo: true,
            precioMax: 100000,
          }),
        })
      )
    })
  })

  it('ejecuta ajuste masivo con filtros de marca, categoría y rango de precios', async () => {
    const user = userEvent.setup()
    mockInitialLoad([
      { id_modelo: 1, nombre_modelo: 'Zapato 1', activo: true, precio_lista: 50000 },
    ])
    api.patch.mockResolvedValueOnce({
      data: { message: 'Ajuste completado', zapatosModificados: 3 },
    })

    render(<Zapatos />)
    expect(await screen.findByText('Zapato 1')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /ajuste masivo de precios/i }))
    await user.type(screen.getByPlaceholderText(/Ej: 15/i), '10')

    await user.click(screen.getByPlaceholderText('Todas las marcas...'))
    await user.click(await screen.findByText('Adidas'))

    await user.click(screen.getByPlaceholderText('Todas las categorías...'))
    await user.click(await screen.findByText('Urbana'))

    await user.type(screen.getByPlaceholderText('0'), '20000')
    await user.type(screen.getByPlaceholderText('Sin tope'), '80000')

    await user.click(screen.getByRole('button', { name: /aplicar ajuste/i }))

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
    const user = userEvent.setup()
    mockInitialLoad([])

    render(<Zapatos />)
    await screen.findByText('No se encontraron modelos de zapatos con los filtros actuales.')

    await user.click(screen.getByRole('button', { name: /ajuste masivo de precios/i }))
    await user.type(screen.getByPlaceholderText(/Ej: 15/i), '0')
    await user.click(screen.getByRole('button', { name: /aplicar ajuste/i }))

    expect(
      await screen.findByText('El porcentaje no puede ser 0% (no generaría ningún cambio).')
    ).toBeInTheDocument()
  })

  it('muestra toast de error si falla la reactivación de un zapato', async () => {
    const user = userEvent.setup()
    mockInitialLoad([
      { id_modelo: 2, nombre_modelo: 'Zapato Inactivo', activo: false, precio_lista: 40000 },
    ])
    api.patch.mockRejectedValueOnce({
      response: { data: { message: 'Error del servidor al reactivar zapato' } },
    })

    render(<Zapatos />)
    expect(await screen.findByText('Zapato Inactivo')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /reactivar/i }))
    await user.click(screen.getByRole('button', { name: /sí, reactivar zapatos/i }))

    expect(
      await screen.findByText('Error del servidor al reactivar zapato')
    ).toBeInTheDocument()
  })

  it('permite deseleccionar la marca en el filtro mediante la opción opcional', async () => {
    const user = userEvent.setup()
    mockInitialLoad([])

    render(<Zapatos />)
    await screen.findByText('No se encontraron modelos de zapatos con los filtros actuales.')

    const inputMarca = screen.getByPlaceholderText('Ej: Nike, Puma...')
    await user.click(inputMarca)
    await user.click(await screen.findByText('Nike'))

    await user.click(inputMarca)
    const optTodas = await screen.findByText('- Todas las marcas -')
    await user.click(optTodas)

    expect(inputMarca).toHaveValue('')
  })

  it('permite tipear, limpiar y cerrar con Escape en el buscador predictivo', async () => {
    const user = userEvent.setup()
    mockInitialLoad([])

    render(<Zapatos />)
    await screen.findByText('No se encontraron modelos de zapatos con los filtros actuales.')

    const inputMarca = screen.getByPlaceholderText('Ej: Nike, Puma...')
    await user.type(inputMarca, 'Ni')

    const toggleButtons = screen.getAllByTitle('Ver sugerencias')
    await user.click(toggleButtons[0])

    await user.keyboard('{Escape}')

    const clearButton = screen.getByTitle('Limpiar')
    await user.click(clearButton)

    expect(inputMarca).toHaveValue('')
  })

  it('muestra mensaje de error si falla una consulta posterior de filtrado en fetchZapatos', async () => {
    const user = userEvent.setup()
    mockInitialLoad([
      { id_modelo: 1, nombre_modelo: 'Zapato Test', activo: true, precio_lista: 50000 },
    ])

    render(<Zapatos />)
    expect(await screen.findByText('Zapato Test')).toBeInTheDocument()

    api.get.mockRejectedValueOnce({
      response: { data: { message: 'Fallo al consultar zapatos filtrados' } },
    })

    await user.click(screen.getByRole('button', { name: /^Buscar$/i }))

    expect(
      await screen.findByText('Fallo al consultar zapatos filtrados')
    ).toBeInTheDocument()
  })

  it('establece y limpia mensajes customValidity en español en los inputs de precios', async () => {
    const user = userEvent.setup()
    mockInitialLoad([])
    render(<Zapatos />)
    await screen.findByText('No se encontraron modelos de zapatos con los filtros actuales.')

    const triggerInvalid = (el, validity) => {
      Object.defineProperty(el, 'validity', { value: validity, configurable: true })
      fireEvent.invalid(el)
    }

    // Inputs del filtro
    const inputMin = screen.getByPlaceholderText('$ 0.00')
    triggerInvalid(inputMin, { rangeUnderflow: true })
    expect(inputMin.validationMessage).toBe('El valor debe ser mayor o igual a 0.')
    triggerInvalid(inputMin, { badInput: true })
    expect(inputMin.validationMessage).toBe('Ingresá un número válido.')
    fireEvent.input(inputMin)
    expect(inputMin.validationMessage).toBe('')

    const inputMax = screen.getByPlaceholderText('Sin límite')
    triggerInvalid(inputMax, { rangeUnderflow: true })
    expect(inputMax.validationMessage).toBe('El valor debe ser mayor o igual a 0.')
    triggerInvalid(inputMax, { badInput: true })
    expect(inputMax.validationMessage).toBe('Ingresá un número válido.')
    fireEvent.input(inputMax)
    expect(inputMax.validationMessage).toBe('')

    // Modal Crear Zapato
    await user.click(screen.getByRole('button', { name: /nuevo zapato/i }))
    const inputPrecio = screen.getByPlaceholderText('0.00')
    triggerInvalid(inputPrecio, { rangeUnderflow: true })
    expect(inputPrecio.validationMessage).toBe('El valor debe ser mayor o igual a 0.01.')
    triggerInvalid(inputPrecio, { valueMissing: true })
    expect(inputPrecio.validationMessage).toBe('El precio de lista es obligatorio.')
    triggerInvalid(inputPrecio, { badInput: true })
    expect(inputPrecio.validationMessage).toBe('Ingresá un número válido.')
    fireEvent.input(inputPrecio)
    expect(inputPrecio.validationMessage).toBe('')
    await user.click(screen.getByRole('button', { name: /cancelar/i }))

    // Modal Ajuste Masivo
    await user.click(screen.getByRole('button', { name: /ajuste masivo de precios/i }))
    const ajusteMin = screen.getByPlaceholderText('0')
    triggerInvalid(ajusteMin, { rangeUnderflow: true })
    expect(ajusteMin.validationMessage).toBe('No se permiten números negativos.')
    fireEvent.input(ajusteMin)
    expect(ajusteMin.validationMessage).toBe('')

    const ajusteMax = screen.getByPlaceholderText('Sin tope')
    triggerInvalid(ajusteMax, { rangeUnderflow: true })
    expect(ajusteMax.validationMessage).toBe('No se permiten números negativos.')
    fireEvent.input(ajusteMax)
    expect(ajusteMax.validationMessage).toBe('')
  })

  it('desvincula el ID si el usuario modifica el texto de una marca que ya tenía ID en edición', async () => {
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

    await user.click(screen.getByRole('button', { name: /editar/i }))
    const inputMarca = screen.getByPlaceholderText('Ej: Nike, Adidas...')
    await user.type(inputMarca, ' extra')

    expect(inputMarca).toHaveValue('Nike extra')
  })

  it('muestra los zapatos con marca o categoría inactiva como inactivos, deshabilita Reactivar y muestra el cartel explicativo', async () => {
    const mockZapatos = [
      {
        id_modelo: 1,
        nombre_modelo: 'Air Max 90',
        id_marca: 1,
        id_categoria: 10,
        precio_lista: 85000,
        activo: true,
        marca_activa: false,
        categoria_activa: true,
        marcas: { id_marca: 1, nombre_marca: 'Nike' },
        categorias: { id_categoria: 10, nombre_categoria: 'Running' },
      },
      {
        id_modelo: 2,
        nombre_modelo: 'Forum Low',
        id_marca: 2,
        id_categoria: 20,
        precio_lista: 70000,
        activo: true,
        marca_activa: true,
        categoria_activa: false,
        marcas: { id_marca: 2, nombre_marca: 'Adidas' },
        categorias: { id_categoria: 20, nombre_categoria: 'Urbana' },
      },
      {
        id_modelo: 3,
        nombre_modelo: 'Retro Doble',
        id_marca: 1,
        id_categoria: 20,
        precio_lista: 65000,
        activo: true,
        marca_activa: false,
        categoria_activa: false,
        marcas: { id_marca: 1, nombre_marca: 'Nike' },
        categorias: { id_categoria: 20, nombre_categoria: 'Urbana' },
      },
    ]
    mockInitialLoad(mockZapatos, { total: 3, lastPage: 1 })

    render(<Zapatos />)

    expect(await screen.findByText('Air Max 90')).toBeInTheDocument()
    expect(screen.getAllByText('Inactivo')).toHaveLength(3)
    expect(screen.getByText('(por marca inactiva)')).toBeInTheDocument()
    expect(screen.getByText('(por categoría inactiva)')).toBeInTheDocument()
    expect(screen.getByText('(por marca y categoría inactivas)')).toBeInTheDocument()

    expect(
      screen.getByText(/Para reactivar un zapato inactivo por marca o categoría inactiva/i)
    ).toBeInTheDocument()

    const botonesReactivar = screen.getAllByRole('button', { name: /reactivar/i })
    expect(botonesReactivar).toHaveLength(3)
    botonesReactivar.forEach((btn) => {
      expect(btn).toBeDisabled()
    })

    // Verifica además que en el modal "+ Nuevo Zapato" solo se ofrecen marcas y categorías activas (activa: true)
    const user = userEvent.setup()
    api.get.mockImplementation((url) => {
      if (url.includes('/marcas')) {
        return Promise.resolve({
          data: {
            data: [
              { id_marca: 1, nombre_marca: 'Nike Inactiva', activa: false },
              { id_marca: 2, nombre_marca: 'Adidas Activa', activa: true },
            ],
          },
        })
      }
      if (url.includes('/categorias')) {
        return Promise.resolve({
          data: {
            data: [
              { id_categoria: 10, nombre_categoria: 'Urbana Inactiva', activa: false },
              { id_categoria: 20, nombre_categoria: 'Running Activa', activa: true },
            ],
          },
        })
      }
      return Promise.resolve({ data: { data: mockZapatos, meta: { total: 3, lastPage: 1 } } })
    })

    await user.click(screen.getByRole('button', { name: /nuevo zapato/i }))
    const inputMarcaModal = screen.getByPlaceholderText('Ej: Nike, Adidas...')
    await user.click(inputMarcaModal)

    expect(await screen.findByText('Adidas Activa')).toBeInTheDocument()
    expect(screen.queryByText('Nike Inactiva')).not.toBeInTheDocument()
    expect(api.get).toHaveBeenCalledWith(
      '/marcas',
      expect.objectContaining({
        params: expect.objectContaining({ activa: true }),
      })
    )
  })
})
