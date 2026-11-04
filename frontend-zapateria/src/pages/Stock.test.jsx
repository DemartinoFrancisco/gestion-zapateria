import { render, screen, within, waitFor, fireEvent } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import Stock from './Stock'
import api from '../api/axiosConfig'

/**
 * la tarea de esta página es:
 * Mostrar el inventario y stock de zapatos:
 * - Listar el inventario paginado con ID de modelo, nombre, marca, talle y stock actual.
 * - Filtrar en el servidor con embudo (marca/categoría -> modelo dependiente), talle y cantidad.
 * - Nunca enmascarar valores negativos de stock como "0 unidades (Sin stock)".
 * - Registrar nuevos talles (con stock inicial en 0) mediante modal accesible validado.
 * - Eliminar físicamente registros de stock por error de tipeo (con modal de confirmación).
 */

vi.mock('../api/axiosConfig')

describe('Página Stock', () => {
  const mockZapatos = [
    {
      id_modelo: 1,
      nombre_modelo: 'Air Max 90',
      id_marca: 1,
      id_categoria: 10,
      precio_lista: 50000,
      activo: true,
      marcas: { id_marca: 1, nombre_marca: 'Nike' },
      categorias: { id_categoria: 10, nombre_categoria: 'Running' },
    },
    {
      id_modelo: 2,
      nombre_modelo: 'Superstar',
      id_marca: 2,
      id_categoria: 20,
      precio_lista: 40000,
      activo: true,
      marcas: { id_marca: 2, nombre_marca: 'Adidas' },
      categorias: { id_categoria: 20, nombre_categoria: 'Urbano' },
    },
    {
      id_modelo: 3,
      nombre_modelo: 'Classic Leather',
      id_marca: 3,
      id_categoria: 30,
      precio_lista: 35000,
      activo: false,
      marcas: { id_marca: 3, nombre_marca: 'Reebok' },
      categorias: { id_categoria: 30, nombre_categoria: 'Casual' },
    },
  ]

  const mockMarcas = [
    { id_marca: 1, nombre_marca: 'Nike' },
    { id_marca: 2, nombre_marca: 'Adidas' },
  ]

  const mockCategorias = [
    { id_categoria: 10, nombre_categoria: 'Running' },
    { id_categoria: 20, nombre_categoria: 'Urbano' },
  ]

  const mockStock = [
    {
      id_inventario: 1,
      id_modelo: 1,
      talle: 42,
      stock_actual: 5,
      modelos_zapatos: {
        id_modelo: 1,
        id_marca: 1,
        id_categoria: 10,
        nombre_modelo: 'Air Max 90',
        marcas: { id_marca: 1, nombre_marca: 'Nike' },
        categorias: { id_categoria: 10, nombre_categoria: 'Running' },
      },
    },
    {
      id_inventario: 2,
      id_modelo: 1,
      talle: 40.5,
      stock_actual: 1,
      modelos_zapatos: {
        id_modelo: 1,
        id_marca: 1,
        id_categoria: 10,
        nombre_modelo: 'Air Max 90',
        marcas: { id_marca: 1, nombre_marca: 'Nike' },
        categorias: { id_categoria: 10, nombre_categoria: 'Running' },
      },
    },
    {
      id_inventario: 3,
      id_modelo: 2,
      talle: 38,
      stock_actual: 0,
      modelos_zapatos: {
        id_modelo: 2,
        id_marca: 2,
        id_categoria: 20,
        nombre_modelo: 'Superstar',
        marcas: { id_marca: 2, nombre_marca: 'Adidas' },
        categorias: { id_categoria: 20, nombre_categoria: 'Urbano' },
      },
    },
    {
      id_inventario: 4,
      id_modelo: 2,
      talle: 39,
      stock_actual: 2,
      modelos_zapatos: {
        id_modelo: 2,
        id_marca: 2,
        id_categoria: 20,
        nombre_modelo: 'Superstar',
        marcas: { id_marca: 2, nombre_marca: 'Adidas' },
        categorias: { id_categoria: 20, nombre_categoria: 'Urbano' },
      },
    },
  ]

  const setupApiMocks = ({
    zapatos = mockZapatos,
    stock = mockStock,
    marcas = mockMarcas,
    categorias = mockCategorias,
    meta,
  } = {}) => {
    api.get.mockImplementation((url, config) => {
      if (url.includes('/zapatos')) {
        let result = [...zapatos]
        const params = config?.params
        if (params?.id_marca) {
          result = result.filter((z) => Number(z.id_marca) === Number(params.id_marca))
        }
        if (params?.id_categoria) {
          result = result.filter((z) => Number(z.id_categoria) === Number(params.id_categoria))
        }
        if (params?.activo !== undefined) {
          result = result.filter((z) => z.activo === params.activo)
        }
        return Promise.resolve({
          data: {
            data: result,
            meta: { total: result.length, lastPage: 1 },
          },
        })
      }
      if (url.includes('/marcas')) {
        return Promise.resolve({ data: marcas })
      }
      if (url.includes('/categorias')) {
        return Promise.resolve({ data: categorias })
      }
      if (url.includes('/stock')) {
        const params = config?.params || {}
        let filtered = [...stock]
        if (params.id_modelo !== undefined) {
          filtered = filtered.filter((s) => Number(s.id_modelo) === Number(params.id_modelo))
        }
        if (params.id_marca !== undefined) {
          filtered = filtered.filter(
            (s) =>
              Number(s.modelos_zapatos?.id_marca ?? s.modelos_zapatos?.marcas?.id_marca) ===
              Number(params.id_marca)
          )
        }
        if (params.id_categoria !== undefined) {
          filtered = filtered.filter(
            (s) =>
              Number(s.modelos_zapatos?.id_categoria ?? s.modelos_zapatos?.categorias?.id_categoria) ===
              Number(params.id_categoria)
          )
        }
        if (params.talle !== undefined) {
          filtered = filtered.filter((s) => Number(s.talle) === Number(params.talle))
        }
        if (params.stock_actual !== undefined) {
          filtered = filtered.filter((s) => Number(s.stock_actual) === Number(params.stock_actual))
        }
        if (params.stockMin !== undefined) {
          filtered = filtered.filter((s) => Number(s.stock_actual) >= Number(params.stockMin))
        }
        if (params.stockMax !== undefined) {
          filtered = filtered.filter((s) => Number(s.stock_actual) <= Number(params.stockMax))
        }
        const computedMeta = meta || {
          total: filtered.length,
          lastPage: Math.max(1, Math.ceil(filtered.length / (params.limit || 10))),
        }
        return Promise.resolve({
          data: {
            data: filtered,
            meta: computedMeta,
          },
        })
      }
      return Promise.resolve({ data: [] })
    })
  }

  const waitForStockLoaded = async () => {
    return await screen.findByText('42')
  }

  beforeEach(() => {
    vi.clearAllMocks()
    setupApiMocks()
  })

  it('muestra el estado de carga y luego lista los registros de stock devueltos por la API', async () => {
    setupApiMocks()

    render(<Stock />)

    expect(screen.getByText('Cargando inventario de stock...')).toBeInTheDocument()

    const airMaxRows = await screen.findAllByText('Air Max 90')
    expect(airMaxRows).toHaveLength(2)
    expect(screen.getAllByText('Superstar')).toHaveLength(2)
    expect(screen.getAllByText('Marca: Nike')).toHaveLength(2)
    expect(screen.getAllByText('Marca: Adidas')).toHaveLength(2)

    expect(screen.getByText('42')).toBeInTheDocument()
    expect(screen.getByText('40.5')).toBeInTheDocument()
    expect(screen.getByText('38')).toBeInTheDocument()
    expect(screen.getByText('39')).toBeInTheDocument()

    expect(screen.getByText('5 unidades')).toBeInTheDocument()
    expect(screen.getByText('1 unidad (Stock bajo)')).toBeInTheDocument()
    expect(screen.getByText('2 unidades (Stock bajo)')).toBeInTheDocument()
    expect(screen.getByText('0 unidades (Sin stock)')).toBeInTheDocument()

    expect(screen.getByText(/total:/i)).toHaveTextContent('Total: 4 registros')
  })

  it('nunca enmascara un stock negativo como 0 unidades y muestra badge de error explícito', async () => {
    setupApiMocks({
      stock: [
        {
          id_inventario: 99,
          id_modelo: 1,
          talle: 41,
          stock_actual: -5,
          modelos_zapatos: {
            nombre_modelo: 'Modelo Anómalo',
            marcas: { nombre_marca: 'Nike' },
          },
        },
      ],
    })

    render(<Stock />)

    expect(await screen.findByText('-5 unidades (Error de stock)')).toBeInTheDocument()
    expect(screen.queryByText('0 unidades (Sin stock)')).not.toBeInTheDocument()
  })

  it('muestra mensaje cuando no hay registros de stock', async () => {
    setupApiMocks({ stock: [], meta: { total: 0, lastPage: 1 } })

    render(<Stock />)

    expect(
      await screen.findByText('No se encontraron registros de stock')
    ).toBeInTheDocument()
    expect(
      screen.getByText('Probá ajustando los filtros de búsqueda por modelo, talle o cantidad.')
    ).toBeInTheDocument()
  })

  it('muestra mensaje de error y permite reintentar si la API falla en la carga inicial', async () => {
    api.get.mockRejectedValueOnce(new Error('Network error'))

    render(<Stock />)

    expect(
      await screen.findByText(
        'No se pudo conectar con el servidor para obtener los datos de stock.'
      )
    ).toBeInTheDocument()

    setupApiMocks()
    await userEvent.setup().click(screen.getByRole('button', { name: /reintentar/i }))

    expect(await waitForStockLoaded()).toBeInTheDocument()
  })

  it('aplica filtros por marca y modelo delegando los parámetros a GET /stock', async () => {
    const user = userEvent.setup()
    setupApiMocks()
    render(<Stock />)
    await waitForStockLoaded()

    const inputModelo = screen.getByPlaceholderText('Elegí primero una marca o categoría...')
    expect(inputModelo).toBeDisabled()

    const inputMarca = screen.getByPlaceholderText('Ej: Nike, Puma...')
    await user.click(inputMarca)
    const opcionNike = await screen.findByText('Nike')
    await user.click(opcionNike)

    expect(inputModelo).not.toBeDisabled()
    expect(inputModelo).toHaveAttribute('placeholder', 'Buscar modelo por nombre...')

    await user.click(inputModelo)
    const opcionModelo = await screen.findByText('Air Max 90 - Nike')
    await user.click(opcionModelo)

    await user.click(screen.getByRole('button', { name: /^Buscar$/i }))

    await waitFor(() => {
      expect(api.get).toHaveBeenCalledWith(
        '/stock',
        expect.objectContaining({
          params: expect.objectContaining({
            page: 1,
            limit: 10,
            id_marca: 1,
            id_modelo: 1,
          }),
        })
      )
    })
  })

  it('gestiona los parámetros dinámicos de modelo cuando se ingresa texto libre en marca o categoría', async () => {
    const user = userEvent.setup()
    setupApiMocks()
    render(<Stock />)
    await waitForStockLoaded()

    const inputMarca = screen.getByPlaceholderText('Ej: Nike, Puma...')
    await user.type(inputMarca, 'Puma')

    const inputModelo = screen.getByPlaceholderText('Buscar modelo por nombre...')
    expect(inputModelo).not.toBeDisabled()

    const inputCat = screen.getByPlaceholderText('Ej: Running, Casual...')
    await user.type(inputCat, 'Botines')

    await user.clear(inputMarca)
    expect(inputMarca).toHaveValue('')

    await user.clear(inputCat)
    expect(inputCat).toHaveValue('')

    expect(
      screen.getByPlaceholderText('Elegí primero una marca o categoría...')
    ).toBeDisabled()
  })

  it('filtra en el servidor por talle y por rango de cantidad en stock (stockMin y stockMax)', async () => {
    const user = userEvent.setup()
    setupApiMocks()
    render(<Stock />)
    await waitForStockLoaded()

    const inputTalle = screen.getByLabelText('Talle específico')
    const inputStockMin = screen.getByLabelText('Stock mín')
    const inputStockMax = screen.getByLabelText('Stock máx')

    await user.type(inputTalle, '40.5')
    await user.type(inputStockMin, '1')
    await user.type(inputStockMax, '6')
    await user.click(screen.getByRole('button', { name: /^Buscar$/i }))

    await waitFor(() => {
      expect(api.get).toHaveBeenCalledWith(
        '/stock',
        expect.objectContaining({
          params: expect.objectContaining({
            talle: 40.5,
            stockMin: 1,
            stockMax: 6,
          }),
        })
      )
    })

    expect(screen.getByText('40.5')).toBeInTheDocument()
    expect(screen.queryByText('42')).not.toBeInTheDocument()
    expect(screen.queryByText('38')).not.toBeInTheDocument()
  })

  it('muestra error de validación si stockMin es mayor que stockMax', async () => {
    const user = userEvent.setup()
    setupApiMocks()
    render(<Stock />)
    await waitForStockLoaded()

    const inputStockMin = screen.getByLabelText('Stock mín')
    const inputStockMax = screen.getByLabelText('Stock máx')

    await user.type(inputStockMin, '10')
    await user.type(inputStockMax, '2')

    const callsBeforeSubmit = api.get.mock.calls.length
    await user.click(screen.getByRole('button', { name: /^Buscar$/i }))

    expect(
      screen.getByText('La cantidad mínima en stock no puede ser mayor a la cantidad máxima.')
    ).toBeInTheDocument()
    expect(api.get.mock.calls.length).toBe(callsBeforeSubmit)
  })

  it('filtra en el servidor por marca sin modelo específico', async () => {
    const user = userEvent.setup()
    setupApiMocks()
    render(<Stock />)
    await waitForStockLoaded()

    const inputMarca = screen.getByPlaceholderText('Ej: Nike, Puma...')
    await user.click(inputMarca)
    const opcionAdidas = await screen.findByText('Adidas')
    await user.click(opcionAdidas)

    await user.click(screen.getByRole('button', { name: /^Buscar$/i }))

    await waitFor(() => {
      expect(api.get).toHaveBeenCalledWith(
        '/stock',
        expect.objectContaining({
          params: expect.objectContaining({ id_marca: 2 }),
        })
      )
    })

    expect(screen.getByText('38')).toBeInTheDocument()
    expect(screen.getByText('39')).toBeInTheDocument()
    expect(screen.queryByText('42')).not.toBeInTheDocument()
    expect(screen.queryByText('40.5')).not.toBeInTheDocument()
  })

  it('filtra en el servidor por categoría sin modelo específico', async () => {
    const user = userEvent.setup()
    setupApiMocks()
    render(<Stock />)
    await waitForStockLoaded()

    const inputCat = screen.getByPlaceholderText('Ej: Running, Casual...')
    await user.click(inputCat)
    const opcionRunning = await screen.findByText('Running')
    await user.click(opcionRunning)

    await user.click(screen.getByRole('button', { name: /^Buscar$/i }))

    await waitFor(() => {
      expect(api.get).toHaveBeenCalledWith(
        '/stock',
        expect.objectContaining({
          params: expect.objectContaining({ id_categoria: 10 }),
        })
      )
    })

    expect(screen.getByText('42')).toBeInTheDocument()
    expect(screen.getByText('40.5')).toBeInTheDocument()
    expect(screen.queryByText('38')).not.toBeInTheDocument()
  })

  it('permite restablecer todos los filtros con el botón Limpiar filtros', async () => {
    const user = userEvent.setup()
    setupApiMocks()
    render(<Stock />)
    await waitForStockLoaded()

    const inputTalle = screen.getByLabelText('Talle específico')
    const inputStockMin = screen.getByLabelText('Stock mín')
    const inputStockMax = screen.getByLabelText('Stock máx')
    await user.type(inputTalle, '42')
    await user.type(inputStockMin, '1')
    await user.type(inputStockMax, '5')

    await user.click(screen.getByRole('button', { name: /limpiar filtros/i }))

    expect(inputTalle).toHaveValue(null)
    expect(inputStockMin).toHaveValue(null)
    expect(inputStockMax).toHaveValue(null)
    expect(api.get).toHaveBeenCalledWith(
      '/stock',
      expect.objectContaining({ params: { page: 1, limit: 10 } })
    )
  })

  it('permite navegar de página y cambiar el límite de registros por página', async () => {
    const user = userEvent.setup()
    setupApiMocks({
      meta: { total: 25, lastPage: 3 },
    })
    render(<Stock />)
    await waitForStockLoaded()

    const botonSiguiente = screen.getByRole('button', { name: /siguiente/i })
    await user.click(botonSiguiente)
    expect(api.get).toHaveBeenCalledWith(
      '/stock',
      expect.objectContaining({ params: { page: 2, limit: 10 } })
    )

    const selectLimit = screen.getByDisplayValue('10')
    await user.selectOptions(selectLimit, '20')
    expect(api.get).toHaveBeenCalledWith(
      '/stock',
      expect.objectContaining({ params: { page: 1, limit: 20 } })
    )
  })

  it('permite registrar un nuevo talle exitosamente desde el modal', async () => {
    const user = userEvent.setup()
    setupApiMocks()
    api.post.mockResolvedValueOnce({
      data: { id_inventario: 99, id_modelo: 1, talle: 43, stock_actual: 0 },
    })

    render(<Stock />)
    await waitForStockLoaded()

    await user.click(screen.getByRole('button', { name: /registrar talle/i }))
    expect(screen.getByRole('dialog')).toHaveAttribute('aria-modal', 'true')
    expect(screen.getByRole('heading', { name: /registrar talle/i })).toBeInTheDocument()

    const modalMarca = screen.getByPlaceholderText('Ej: Nike, Adidas...')
    await user.click(modalMarca)
    const opcionNike = await screen.findByText('Nike')
    await user.click(opcionNike)

    const modalModelo = screen.getByPlaceholderText('Buscar modelo por nombre...')
    await user.click(modalModelo)
    const opcionModelo = await screen.findByText('Air Max 90 - Nike')
    await user.click(opcionModelo)

    const inputTalle = document.getElementById('modal_talle')
    await user.type(inputTalle, '43')

    await user.click(screen.getByRole('button', { name: /guardar talle/i }))

    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith('/stock', {
        id_modelo: 1,
        talle: 43,
      })
    })

    expect(
      await screen.findByText(
        'Talle 43 registrado exitosamente con stock inicial de 0.'
      )
    ).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: /registrar talle/i })).not.toBeInTheDocument()
  })

  it('muestra error de validación en el modal si faltan campos o el talle es inválido', async () => {
    const user = userEvent.setup()
    setupApiMocks()
    render(<Stock />)
    await waitForStockLoaded()

    await user.click(screen.getByRole('button', { name: /registrar talle/i }))

    await user.click(screen.getByRole('button', { name: /guardar talle/i }))
    expect(
      await screen.findByText('Faltan completar campos obligatorios')
    ).toBeInTheDocument()

    const modalMarca = screen.getByPlaceholderText('Ej: Nike, Adidas...')
    await user.click(modalMarca)
    await user.click(await screen.findByText('Nike'))

    const modalModelo = screen.getByPlaceholderText('Buscar modelo por nombre...')
    await user.type(modalModelo, 'Inexistente')

    const inputTalle = document.getElementById('modal_talle')
    await user.type(inputTalle, '40')
    await user.click(screen.getByRole('button', { name: /guardar talle/i }))

    expect(
      await screen.findByText('Debés seleccionar un modelo válido de la lista.')
    ).toBeInTheDocument()

    await user.clear(modalModelo)
    await user.click(modalModelo)
    await user.click(await screen.findByText('Air Max 90 - Nike'))

    await user.clear(inputTalle)
    await user.type(inputTalle, '0')
    await user.click(screen.getByRole('button', { name: /guardar talle/i }))

    expect(await screen.findByText('El talle debe ser mayor a 0.')).toBeInTheDocument()

    await user.clear(inputTalle)
    await user.type(inputTalle, '-2')
    await user.click(screen.getByRole('button', { name: /guardar talle/i }))

    expect(
      await screen.findByText('No se permiten números negativos.')
    ).toBeInTheDocument()
  })

  it('muestra error específico si el servidor indica que el talle ya existe o modelo inactivo', async () => {
    const user = userEvent.setup()
    setupApiMocks()
    render(<Stock />)
    await waitForStockLoaded()

    await user.click(screen.getByRole('button', { name: /registrar talle/i }))

    const modalMarca = screen.getByPlaceholderText('Ej: Nike, Adidas...')
    await user.click(modalMarca)
    await user.click(await screen.findByText('Nike'))

    const modalModelo = screen.getByPlaceholderText('Buscar modelo por nombre...')
    await user.click(modalModelo)
    await user.click(await screen.findByText('Air Max 90 - Nike'))

    const inputTalle = document.getElementById('modal_talle')
    await user.type(inputTalle, '42')

    api.post.mockRejectedValueOnce({
      response: {
        status: 409,
        data: { message: 'Este zapato ya tiene este talle registrado' },
      },
    })
    await user.click(screen.getByRole('button', { name: /guardar talle/i }))

    expect(
      await screen.findByText(
        'Este talle ya existe en el inventario para este modelo.'
      )
    ).toBeInTheDocument()

    api.post.mockRejectedValueOnce({
      response: {
        status: 400,
        data: { message: 'El modelo se encuentra inactivo' },
      },
    })
    await user.click(screen.getByRole('button', { name: /guardar talle/i }))

    expect(
      await screen.findByText(
        'No se pueden registrar nuevos talles en un modelo inactivo.'
      )
    ).toBeInTheDocument()

    api.post.mockRejectedValueOnce({
      response: {
        status: 500,
        data: { message: ['Fallo en base de datos', 'Intente más tarde'] },
      },
    })
    await user.click(screen.getByRole('button', { name: /guardar talle/i }))

    expect(
      await screen.findByText('Fallo en base de datos, Intente más tarde')
    ).toBeInTheDocument()
  })

  it('permite cerrar el modal de registrar talle sin guardar (Cancelar, cruz, Escape y backdrop)', async () => {
    const user = userEvent.setup()
    setupApiMocks()
    render(<Stock />)
    await waitForStockLoaded()

    await user.click(screen.getByRole('button', { name: /registrar talle/i }))
    expect(screen.getByRole('heading', { name: /registrar talle/i })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /cancelar/i }))
    expect(screen.queryByRole('heading', { name: /registrar talle/i })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /registrar talle/i }))
    await user.click(screen.getByLabelText('Cerrar modal'))
    expect(screen.queryByRole('heading', { name: /registrar talle/i })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /registrar talle/i }))
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('heading', { name: /registrar talle/i })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /registrar talle/i }))
    const backdrop = screen.getByRole('heading', { name: /registrar talle/i }).closest('.fixed')
    fireEvent.click(backdrop)
    expect(screen.queryByRole('heading', { name: /registrar talle/i })).not.toBeInTheDocument()
  })

  it('permite eliminar un registro de stock tras confirmación en el modal', async () => {
    const user = userEvent.setup()
    setupApiMocks()
    api.delete.mockResolvedValueOnce({})

    render(<Stock />)
    await waitForStockLoaded()

    const botonesEliminar = screen.getAllByRole('button', {
      name: /eliminar \(error de tipeo\)/i,
    })
    await user.click(botonesEliminar[0])

    expect(
      await screen.findByText('¿Eliminar talle 42 del modelo "Air Max 90"?')
    ).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /sí, eliminar fila/i }))

    await waitFor(() => {
      expect(api.delete).toHaveBeenCalledWith('/stock/1')
    })

    expect(
      await screen.findByText('Registro de stock eliminado exitosamente.')
    ).toBeInTheDocument()
  })

  it('retrocede automáticamente de página si se elimina el único elemento de una página mayor a 1', async () => {
    const user = userEvent.setup()
    setupApiMocks({
      stock: [{ id_inventario: 50, id_modelo: 1, talle: 44, stock_actual: 3 }],
      meta: { total: 11, lastPage: 2 },
    })
    api.delete.mockResolvedValueOnce({})

    render(<Stock />)
    expect(await screen.findByText('44')).toBeInTheDocument()

    const botonSiguiente = screen.getByRole('button', { name: /siguiente/i })
    await user.click(botonSiguiente)

    const botonEliminar = screen.getByRole('button', {
      name: /eliminar \(error de tipeo\)/i,
    })
    await user.click(botonEliminar)

    await user.click(screen.getByRole('button', { name: /sí, eliminar fila/i }))

    await waitFor(() => {
      expect(api.get).toHaveBeenCalledWith(
        '/stock',
        expect.objectContaining({ params: { page: 1, limit: 10 } })
      )
    })
  })

  it('muestra toast de error si el servidor rechaza la eliminación de un registro de stock', async () => {
    const user = userEvent.setup()
    setupApiMocks()
    api.delete.mockRejectedValueOnce({
      response: {
        data: {
          message:
            'No se puede eliminar el registro de inventario porque tiene movimientos asociados.',
        },
      },
    })

    render(<Stock />)
    await waitForStockLoaded()

    const botonesEliminar = screen.getAllByRole('button', {
      name: /eliminar \(error de tipeo\)/i,
    })
    await user.click(botonesEliminar[0])

    await user.click(screen.getByRole('button', { name: /sí, eliminar fila/i }))

    expect(
      await screen.findByText(
        'No se puede eliminar el registro de inventario porque tiene movimientos asociados.'
      )
    ).toBeInTheDocument()
  })

  it('permite cerrar el modal de confirmación sin ejecutar la eliminación (Cancelar y backdrop)', async () => {
    const user = userEvent.setup()
    setupApiMocks()

    render(<Stock />)
    await waitForStockLoaded()

    const botonesEliminar = screen.getAllByRole('button', {
      name: /eliminar \(error de tipeo\)/i,
    })
    await user.click(botonesEliminar[0])

    const modalTitle = await screen.findByText('¿Eliminar talle 42 del modelo "Air Max 90"?')
    expect(modalTitle).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /cancelar/i }))

    expect(
      screen.queryByText('¿Eliminar talle 42 del modelo "Air Max 90"?')
    ).not.toBeInTheDocument()

    await user.click(botonesEliminar[0])
    const backdrop = (await screen.findByText('¿Eliminar talle 42 del modelo "Air Max 90"?')).closest('.fixed')
    fireEvent.click(backdrop)
    expect(
      screen.queryByText('¿Eliminar talle 42 del modelo "Air Max 90"?')
    ).not.toBeInTheDocument()
  })

  it('permite cerrar el toast de notificación haciendo clic en la cruz', async () => {
    const user = userEvent.setup()
    setupApiMocks()
    api.delete.mockResolvedValueOnce({})

    render(<Stock />)
    await waitForStockLoaded()

    const botonesEliminar = screen.getAllByRole('button', {
      name: /eliminar \(error de tipeo\)/i,
    })
    await user.click(botonesEliminar[0])
    await user.click(screen.getByRole('button', { name: /sí, eliminar fila/i }))

    expect(
      await screen.findByText('Registro de stock eliminado exitosamente.')
    ).toBeInTheDocument()

    await user.click(screen.getByLabelText('Cerrar notificación'))

    expect(
      screen.queryByText('Registro de stock eliminado exitosamente.')
    ).not.toBeInTheDocument()
  })

  it('formatea correctamente los números de talle enteros, decimales y no numéricos', async () => {
    setupApiMocks({
      stock: [
        { id_inventario: 1, id_modelo: 1, talle: '41.0', stock_actual: 4 },
        { id_inventario: 2, id_modelo: 1, talle: '42.5', stock_actual: 4 },
        { id_inventario: 3, id_modelo: 1, talle: 'Unico', stock_actual: 4 },
      ],
    })

    render(<Stock />)

    expect(await screen.findByText('41')).toBeInTheDocument()
    expect(screen.getByText('42.5')).toBeInTheDocument()
    expect(screen.getByText('Unico')).toBeInTheDocument()
  })

  it('establece y limpia mensajes customValidity en español en los inputs de talle y cantidad', async () => {
    const user = userEvent.setup()
    setupApiMocks()
    render(<Stock />)
    await waitForStockLoaded()

    const triggerInvalid = (el, validity) => {
      Object.defineProperty(el, 'validity', { value: validity, configurable: true })
      fireEvent.invalid(el)
    }

    const inputTalle = screen.getByLabelText('Talle específico')
    triggerInvalid(inputTalle, { rangeUnderflow: true })
    expect(inputTalle.validationMessage).toBe('El valor debe ser mayor o igual a 0.')
    triggerInvalid(inputTalle, { badInput: true })
    expect(inputTalle.validationMessage).toBe('Ingresá un número válido.')
    fireEvent.input(inputTalle)
    expect(inputTalle.validationMessage).toBe('')

    const inputStockMin = screen.getByLabelText('Stock mín')
    triggerInvalid(inputStockMin, { rangeUnderflow: true })
    expect(inputStockMin.validationMessage).toBe('El valor debe ser mayor o igual a 0.')
    triggerInvalid(inputStockMin, { badInput: true })
    expect(inputStockMin.validationMessage).toBe('Ingresá un número válido.')
    fireEvent.input(inputStockMin)
    expect(inputStockMin.validationMessage).toBe('')

    const inputStockMax = screen.getByLabelText('Stock máx')
    triggerInvalid(inputStockMax, { rangeUnderflow: true })
    expect(inputStockMax.validationMessage).toBe('El valor debe ser mayor o igual a 0.')
    triggerInvalid(inputStockMax, { badInput: true })
    expect(inputStockMax.validationMessage).toBe('Ingresá un número válido.')
    fireEvent.input(inputStockMax)
    expect(inputStockMax.validationMessage).toBe('')

    fireEvent.change(inputTalle, { target: { name: 'talle', value: '-1' } })
    expect(inputTalle.validationMessage).toBe('El valor debe ser mayor o igual a 0.')
    fireEvent.change(inputStockMin, { target: { name: 'stockMin', value: '-2' } })
    expect(inputStockMin.validationMessage).toBe('El valor debe ser mayor o igual a 0.')
    fireEvent.change(inputStockMax, { target: { name: 'stockMax', value: '-3' } })
    expect(inputStockMax.validationMessage).toBe('El valor debe ser mayor o igual a 0.')

    const callsBeforeSubmit = api.get.mock.calls.length
    await user.click(screen.getByRole('button', { name: /^Buscar$/i }))
    expect(api.get.mock.calls.length).toBe(callsBeforeSubmit)

    await user.click(screen.getByRole('button', { name: /registrar talle/i }))
    const modalTalle = document.getElementById('modal_talle')
    triggerInvalid(modalTalle, { rangeUnderflow: true })
    expect(modalTalle.validationMessage).toBe('No se permiten números negativos ni cero.')
    triggerInvalid(modalTalle, { badInput: true })
    expect(modalTalle.validationMessage).toBe('Ingresá un número válido.')
    fireEvent.input(modalTalle)
    expect(modalTalle.validationMessage).toBe('')
    await user.click(screen.getByRole('button', { name: /cancelar/i }))
  })

  it('muestra mensaje de error si falla una consulta posterior en fetchStock', async () => {
    const user = userEvent.setup()
    setupApiMocks()
    render(<Stock />)
    await waitForStockLoaded()

    api.get.mockImplementation((url) => {
      if (url.includes('/stock')) {
        return Promise.reject({
          response: { data: { message: 'Fallo al consultar stock actualizado' } },
        })
      }
      return Promise.resolve({ data: [] })
    })

    await user.click(screen.getByRole('button', { name: /^Buscar$/i }))

    expect(
      await screen.findByText('Fallo al consultar stock actualizado')
    ).toBeInTheDocument()
  })

  it('gestiona items con propiedades anidadas alternativas o sin datos de zapato', async () => {
    setupApiMocks({
      stock: [
        {
          id_inventario: 80,
          id_modelo: 999,
          modelos_zapatos: {
            nombre_modelo: 'Zapato Especial Anidado',
            marcas: { nombre_marca: 'Especial' },
          },
          talle: 41,
          stock_actual: 10,
        },
        {
          id_inventario: 81,
          id_modelo: 888,
          nombre_modelo: 'Zapato Fallback',
          talle: 40,
          stock_actual: 0,
        },
        {
          id_inventario: 82,
          id_modelo: 777,
          talle: 42,
          stock_actual: 3,
        },
      ],
    })

    render(<Stock />)

    expect(await screen.findByText('Zapato Especial Anidado')).toBeInTheDocument()
    expect(screen.getByText('Marca: Especial')).toBeInTheDocument()
    expect(screen.getByText('Zapato Fallback')).toBeInTheDocument()
    expect(screen.getByText('Modelo #777')).toBeInTheDocument()
  })

  it('gestiona la selección y limpieza de categoría y marca en el modal de registrar talle', async () => {
    const user = userEvent.setup()
    setupApiMocks()
    render(<Stock />)
    await waitForStockLoaded()

    await user.click(screen.getByRole('button', { name: /registrar talle/i }))
    const modal = screen.getByRole('heading', { name: /registrar talle/i }).closest('.fixed')

    const modalCat = within(modal).getByPlaceholderText('Ej: Running, Casual...')
    await user.click(modalCat)
    const opcionRunning = await screen.findByText('Running')
    await user.click(opcionRunning)

    const modalModelo = within(modal).getByPlaceholderText('Buscar modelo por nombre...')
    expect(modalModelo).not.toBeDisabled()

    await user.type(modalModelo, 'Modelo Test')
    await user.clear(modalModelo)
    expect(modalModelo).toHaveValue('')

    const modalMarca = within(modal).getByPlaceholderText('Ej: Nike, Adidas...')
    await user.type(modalMarca, 'Marca Test')
    await user.clear(modalMarca)
    expect(modalMarca).toHaveValue('')

    await user.clear(modalCat)
    expect(modalCat).toHaveValue('')

    await user.click(within(modal).getByRole('button', { name: /cancelar/i }))
  })

  it('limpia filtros y dependencias en la barra de búsqueda al borrar texto de categoría y marca', async () => {
    const user = userEvent.setup()
    setupApiMocks()
    render(<Stock />)
    await waitForStockLoaded()

    const inputCat = screen.getByPlaceholderText('Ej: Running, Casual...')
    await user.click(inputCat)
    await user.click(await screen.findByText('Running'))

    const inputModelo = screen.getByPlaceholderText('Buscar modelo por nombre...')
    await user.click(inputModelo)
    await user.click(await screen.findByText('Air Max 90 - Nike'))

    await user.clear(inputModelo)
    expect(inputModelo).toHaveValue('')

    await user.clear(inputCat)
    expect(inputCat).toHaveValue('')

    const inputMarca = screen.getByPlaceholderText('Ej: Nike, Puma...')
    await user.type(inputMarca, 'Nike')
    await user.clear(inputMarca)
    expect(inputMarca).toHaveValue('')
  })

  it('comprueba validaciones HTML5 nativas en el submit del buscador', async () => {
    setupApiMocks()
    render(<Stock />)
    await waitForStockLoaded()

    const form = screen.getByPlaceholderText('Ej: Nike, Puma...').closest('form')
    const mockReportValidity = vi.fn()
    form.checkValidity = () => false
    form.reportValidity = mockReportValidity

    fireEvent.submit(form)

    expect(mockReportValidity).toHaveBeenCalled()
  })
})
