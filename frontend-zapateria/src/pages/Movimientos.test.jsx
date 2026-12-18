import { render, screen, within, waitFor, fireEvent } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import Movimientos from './Movimientos'
import api from '../api/axiosConfig'

/**
 * la tarea de esta página es:
 * Administrar el historial de movimientos de stock:
 * - Listar movimientos paginados desde el servidor con ID, modelo, marca, categoría, talle, tipo, cantidad, fecha/hora y observación.
 * - Filtrar en el servidor mediante GET /movimientos unificado (id_marca/marca, id_categoria/categoria, id_modelo/search, id_inventario, fechas y tipo).
 * - Validar que fechaDesde no sea posterior a fechaHasta.
 * - Registrar nuevos ingresos y egresos de stock mediante modal accesible con validaciones estrictas y control de stock disponible.
 */

vi.mock('../api/axiosConfig')

describe('Página Movimientos', () => {
  const mockMarcas = [
    { id_marca: 1, nombre_marca: 'Nike' },
    { id_marca: 2, nombre_marca: 'Adidas' },
    { id_marca: 3, nombre_marca: 'Puma' },
  ]

  const mockCategorias = [
    { id_categoria: 10, nombre_categoria: 'Running' },
    { id_categoria: 20, nombre_categoria: 'Urbano' },
    { id_categoria: 30, nombre_categoria: 'Futbol' },
  ]

  const mockZapatos = [
    {
      id_modelo: 1,
      nombre_modelo: 'Air Max 90',
      id_marca: 1,
      id_categoria: 10,
      activo: true,
      marcas: { id_marca: 1, nombre_marca: 'Nike' },
      categorias: { id_categoria: 10, nombre_categoria: 'Running' },
    },
    {
      id_modelo: 2,
      nombre_modelo: 'Superstar',
      id_marca: 2,
      id_categoria: 20,
      activo: true,
      marcas: { id_marca: 2, nombre_marca: 'Adidas' },
      categorias: { id_categoria: 20, nombre_categoria: 'Urbano' },
    },
    {
      id_modelo: 3,
      nombre_modelo: 'Predator',
      id_marca: 2,
      id_categoria: 30,
      activo: false,
      marcas: { id_marca: 2, nombre_marca: 'Adidas' },
      categorias: { id_categoria: 30, nombre_categoria: 'Futbol' },
    },
    {
      id_modelo: 4,
      nombre_modelo: 'Stan Smith',
      id_marca: 2,
      id_categoria: 20,
      activo: true,
      marcas: { id_marca: 2, nombre_marca: 'Adidas' },
      categorias: { id_categoria: 20, nombre_categoria: 'Urbano' },
    },
  ]

  const mockTalles = {
    1: [
      { id_inventario: 101, id_modelo: 1, talle: 42, stock_actual: 10 },
      { id_inventario: 102, id_modelo: 1, talle: 40.5, stock_actual: 2 },
    ],
    2: [{ id_inventario: 201, id_modelo: 2, talle: 38, stock_actual: 5 }],
    3: [],
    4: [],
  }

  const mockMovimientos = [
    {
      id_movimiento: 1,
      tipo: 'INGRESO',
      cantidad: 5,
      fecha_hora: '2026-03-10T14:30:00Z',
      observacion: 'Llegada de fábrica',
      inventario_talles: {
        id_inventario: 101,
        id_modelo: 1,
        talle: 42,
        stock_actual: 10,
        modelos_zapatos: {
          id_modelo: 1,
          nombre_modelo: 'Air Max 90',
          marcas: { id_marca: 1, nombre_marca: 'Nike' },
          categorias: { id_categoria: 10, nombre_categoria: 'Running' },
        },
      },
    },
    {
      id_movimiento: 2,
      tipo: 'SALIDA',
      cantidad: 2,
      fecha_hora: '2026-03-15T18:00:00Z',
      observacion: 'Venta mostrador',
      inventario_talles: {
        id_inventario: 102,
        id_modelo: 1,
        talle: 40.5,
        stock_actual: 2,
        modelos_zapatos: {
          id_modelo: 1,
          nombre_modelo: 'Air Max 90',
          marcas: { id_marca: 1, nombre_marca: 'Nike' },
          categorias: { id_categoria: 10, nombre_categoria: 'Running' },
        },
      },
    },
    {
      id_movimiento: 3,
      tipo: 'INGRESO',
      cantidad: 8,
      fecha_hora: '2026-03-20T10:15:00Z',
      observacion: '',
      inventario_talles: {
        id_inventario: 201,
        id_modelo: 2,
        talle: 38,
        stock_actual: 5,
        modelos_zapatos: {
          id_modelo: 2,
          nombre_modelo: 'Superstar',
          marcas: { id_marca: 2, nombre_marca: 'Adidas' },
          categorias: { id_categoria: 20, nombre_categoria: 'Urbano' },
        },
      },
    },
  ]

  const setupApiMocks = ({
    zapatos = mockZapatos,
    marcas = mockMarcas,
    categorias = mockCategorias,
    movimientos = mockMovimientos,
    talles = mockTalles,
    meta,
  } = {}) => {
    api.get.mockImplementation((url, config) => {
      if (url.includes('/marcas')) {
        return Promise.resolve({ data: marcas })
      }
      if (url.includes('/categorias')) {
        return Promise.resolve({ data: categorias })
      }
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
      if (url.startsWith('/stock/modelo/')) {
        const parts = url.split('/')
        const modeloId = Number(parts[parts.length - 1])
        const list = talles[modeloId] || []
        return Promise.resolve({ data: list })
      }
      if (url.includes('/movimientos')) {
        const params = config?.params || {}
        let filtered = [...movimientos]
        if (params.id_inventario !== undefined) {
          filtered = filtered.filter(
            (m) => Number(m.inventario_talles?.id_inventario) === Number(params.id_inventario)
          )
        }
        if (params.id_modelo !== undefined) {
          filtered = filtered.filter(
            (m) => Number(m.inventario_talles?.id_modelo) === Number(params.id_modelo)
          )
        }
        if (params.search) {
          const term = params.search.toLowerCase()
          filtered = filtered.filter((m) =>
            (m.inventario_talles?.modelos_zapatos?.nombre_modelo || '').toLowerCase().includes(term)
          )
        }
        if (params.id_marca !== undefined) {
          filtered = filtered.filter(
            (m) =>
              Number(m.inventario_talles?.modelos_zapatos?.marcas?.id_marca) ===
              Number(params.id_marca)
          )
        }
        if (params.marca) {
          const term = params.marca.toLowerCase()
          filtered = filtered.filter((m) =>
            (m.inventario_talles?.modelos_zapatos?.marcas?.nombre_marca || '')
              .toLowerCase()
              .includes(term)
          )
        }
        if (params.id_categoria !== undefined) {
          filtered = filtered.filter(
            (m) =>
              Number(m.inventario_talles?.modelos_zapatos?.categorias?.id_categoria) ===
              Number(params.id_categoria)
          )
        }
        if (params.categoria) {
          const term = params.categoria.toLowerCase()
          filtered = filtered.filter((m) =>
            (m.inventario_talles?.modelos_zapatos?.categorias?.nombre_categoria || '')
              .toLowerCase()
              .includes(term)
          )
        }
        if (params.tipo) {
          filtered = filtered.filter((m) => m.tipo === params.tipo)
        }
        if (params.fechaDesde) {
          const desde = new Date(params.fechaDesde).getTime()
          filtered = filtered.filter((m) => new Date(m.fecha_hora).getTime() >= desde)
        }
        if (params.fechaHasta) {
          const hasta = new Date(params.fechaHasta)
          hasta.setUTCHours(23, 59, 59, 999)
          filtered = filtered.filter((m) => new Date(m.fecha_hora).getTime() <= hasta.getTime())
        }

        const computedMeta =
          meta !== undefined
            ? meta
            : {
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

  const waitForMovimientosLoaded = async () => {
    return await screen.findByText('#1')
  }

  beforeEach(() => {
    vi.resetAllMocks()
    setupApiMocks()
  })

  it('muestra el estado de carga y luego lista los movimientos devueltos por la API', async () => {
    setupApiMocks()

    render(<Movimientos />)

    expect(screen.getByText('Cargando movimientos de stock...')).toBeInTheDocument()

    expect(await waitForMovimientosLoaded()).toBeInTheDocument()
    expect(screen.getByText('#2')).toBeInTheDocument()
    expect(screen.getByText('#3')).toBeInTheDocument()

    expect(screen.getAllByText('Air Max 90')).toHaveLength(2)
    expect(screen.getByText('Superstar')).toBeInTheDocument()
    expect(screen.getAllByText('INGRESO')).toHaveLength(2)
    expect(screen.getByText('SALIDA')).toBeInTheDocument()

    expect(screen.getByText('+5')).toBeInTheDocument()
    expect(screen.getByText('-2')).toBeInTheDocument()
    expect(screen.getByText('+8')).toBeInTheDocument()

    expect(screen.getByText('Talle 42')).toBeInTheDocument()
    expect(screen.getByText('Talle 40.5')).toBeInTheDocument()
    expect(screen.getByText('Talle 38')).toBeInTheDocument()
    expect(screen.getByText('Llegada de fábrica')).toBeInTheDocument()
    expect(screen.getByText('Venta mostrador')).toBeInTheDocument()
    expect(screen.getByText('Sin observación')).toBeInTheDocument()

    expect(screen.getByText(/total:/i)).toHaveTextContent('Total: 3 movimientos')
  })

  it('muestra mensaje cuando no hay movimientos registrados', async () => {
    setupApiMocks({ movimientos: [], meta: { total: 0, lastPage: 1 } })

    render(<Movimientos />)

    expect(
      await screen.findByText('No hay movimientos registrados con estos filtros.')
    ).toBeInTheDocument()
    expect(
      screen.getByText(
        'Ajustá los filtros de marca, categoría, modelo, fechas o tipo para ver más resultados.'
      )
    ).toBeInTheDocument()
  })

  it('muestra mensaje de error y permite reintentar si la API falla en la carga inicial', async () => {
    api.get.mockRejectedValueOnce(new Error('Network error'))

    render(<Movimientos />)

    expect(
      await screen.findByText(
        'No se pudo conectar con el servidor para obtener los movimientos.'
      )
    ).toBeInTheDocument()

    setupApiMocks()
    await userEvent.setup().click(screen.getByRole('button', { name: /reintentar/i }))
    expect(await waitForMovimientosLoaded()).toBeInTheDocument()
  })

  it('filtra por talle específico enviando id_inventario paginado a GET /movimientos', async () => {
    const user = userEvent.setup()
    setupApiMocks()
    render(<Movimientos />)
    await waitForMovimientosLoaded()

    const inputMarca = screen.getByPlaceholderText('Ej: Nike, Puma...')
    await user.click(inputMarca)
    await user.click(await screen.findByText('Nike'))

    const inputModelo = screen.getByPlaceholderText('Buscar modelo por nombre...')
    await user.click(inputModelo)
    await user.click(await screen.findByText('Air Max 90 - Nike'))

    const selectTalle = await screen.findByRole('combobox', { name: /^talle específico$/i })
    await waitFor(() => {
      expect(screen.getByText(/Talle 42 \(Stock actual: 10\)/i)).toBeInTheDocument()
    })
    await user.selectOptions(selectTalle, '101')

    await user.click(screen.getByRole('button', { name: /^Buscar$/i }))

    await waitFor(() => {
      expect(api.get).toHaveBeenCalledWith(
        '/movimientos',
        expect.objectContaining({
          params: expect.objectContaining({
            page: 1,
            limit: 10,
            id_marca: 1,
            id_modelo: 1,
            id_inventario: 101,
          }),
        })
      )
    })
  })

  it('filtra por modelo enviando id_modelo paginado a GET /movimientos', async () => {
    const user = userEvent.setup()
    setupApiMocks()
    render(<Movimientos />)
    await waitForMovimientosLoaded()

    const inputMarca = screen.getByPlaceholderText('Ej: Nike, Puma...')
    await user.click(inputMarca)
    await user.click(await screen.findByText('Nike'))

    const inputModelo = screen.getByPlaceholderText('Buscar modelo por nombre...')
    await user.click(inputModelo)
    await user.click(await screen.findByText('Air Max 90 - Nike'))

    await user.click(screen.getByRole('button', { name: /^Buscar$/i }))

    await waitFor(() => {
      expect(api.get).toHaveBeenCalledWith(
        '/movimientos',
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

  it('filtra por categoría enviando id_categoria paginado a GET /movimientos', async () => {
    const user = userEvent.setup()
    setupApiMocks()
    render(<Movimientos />)
    await waitForMovimientosLoaded()

    const inputCat = screen.getByPlaceholderText('Ej: Running, Casual...')
    await user.click(inputCat)
    const dropdownItem = await screen.findByText('Running', { selector: 'span.truncate' })
    await user.click(dropdownItem)

    await user.click(screen.getByRole('button', { name: /^Buscar$/i }))

    await waitFor(() => {
      expect(api.get).toHaveBeenCalledWith(
        '/movimientos',
        expect.objectContaining({
          params: expect.objectContaining({
            page: 1,
            limit: 10,
            id_categoria: 10,
          }),
        })
      )
    })
  })

  it('filtra por marca enviando id_marca paginado a GET /movimientos', async () => {
    const user = userEvent.setup()
    setupApiMocks()
    render(<Movimientos />)
    await waitForMovimientosLoaded()

    const inputMarca = screen.getByPlaceholderText('Ej: Nike, Puma...')
    await user.click(inputMarca)
    await user.click(await screen.findByText('Adidas'))

    await user.click(screen.getByRole('button', { name: /^Buscar$/i }))

    await waitFor(() => {
      expect(api.get).toHaveBeenCalledWith(
        '/movimientos',
        expect.objectContaining({
          params: expect.objectContaining({
            page: 1,
            limit: 10,
            id_marca: 2,
          }),
        })
      )
    })
  })

  it('envía parámetros parciales (marca, categoria, search) al servidor cuando el usuario tipea texto libre', async () => {
    const user = userEvent.setup()
    setupApiMocks()
    render(<Movimientos />)
    await waitForMovimientosLoaded()

    // Caso 1: Texto libre de marca
    const inputMarca = screen.getByPlaceholderText('Ej: Nike, Puma...')
    await user.type(inputMarca, 'nik')
    await user.click(screen.getByRole('button', { name: /^Buscar$/i }))

    await waitFor(() => {
      expect(api.get).toHaveBeenCalledWith(
        '/movimientos',
        expect.objectContaining({
          params: expect.objectContaining({ marca: 'nik', page: 1 }),
        })
      )
    })

    // Caso 2: Texto libre de categoría
    await user.click(screen.getByRole('button', { name: /limpiar filtros/i }))
    await waitForMovimientosLoaded()
    const inputCat = screen.getByPlaceholderText('Ej: Running, Casual...')
    await user.type(inputCat, 'run')
    await user.click(screen.getByRole('button', { name: /^Buscar$/i }))

    await waitFor(() => {
      expect(api.get).toHaveBeenCalledWith(
        '/movimientos',
        expect.objectContaining({
          params: expect.objectContaining({ categoria: 'run', page: 1 }),
        })
      )
    })

    // Caso 3: Texto libre de modelo
    await user.click(screen.getByRole('button', { name: /limpiar filtros/i }))
    await waitForMovimientosLoaded()
    const inputMarca2 = screen.getByPlaceholderText('Ej: Nike, Puma...')
    await user.click(inputMarca2)
    await user.click(await screen.findByText('Nike'))
    const inputModelo = screen.getByPlaceholderText('Buscar modelo por nombre...')
    await user.type(inputModelo, 'air')
    await user.click(screen.getByRole('button', { name: /^Buscar$/i }))

    await waitFor(() => {
      expect(api.get).toHaveBeenCalledWith(
        '/movimientos',
        expect.objectContaining({
          params: expect.objectContaining({ id_marca: 1, search: 'air', page: 1 }),
        })
      )
    })
  })

  it('envía fechas y tipo de movimiento en la consulta general con paginación y valida rango invertido', async () => {
    const user = userEvent.setup()
    setupApiMocks()
    render(<Movimientos />)
    await waitForMovimientosLoaded()

    const inputFechaDesde = screen.getByLabelText('Fecha desde')
    const inputFechaHasta = screen.getByLabelText('Fecha hasta')
    const selectTipo = screen.getByLabelText('Tipo de movimiento')

    // Primero probamos rango invertido (fechaDesde > fechaHasta)
    fireEvent.change(inputFechaDesde, { target: { value: '2026-04-10' } })
    fireEvent.change(inputFechaHasta, { target: { value: '2026-03-01' } })
    await user.click(screen.getByRole('button', { name: /^Buscar$/i }))

    expect(
      screen.getByText('La fecha "desde" no puede ser posterior a la fecha "hasta".')
    ).toBeInTheDocument()

    // Ahora rango válido
    fireEvent.change(inputFechaDesde, { target: { value: '2026-03-01' } })
    fireEvent.change(inputFechaHasta, { target: { value: '2026-03-31' } })
    await user.selectOptions(selectTipo, 'INGRESO')

    await user.click(screen.getByRole('button', { name: /^Buscar$/i }))

    await waitFor(() => {
      expect(api.get).toHaveBeenCalledWith(
        '/movimientos',
        expect.objectContaining({
          params: {
            page: 1,
            limit: 10,
            fechaDesde: '2026-03-01',
            fechaHasta: '2026-03-31',
            tipo: 'INGRESO',
          },
        })
      )
    })
  })

  it('filtra en el servidor por tipo y rango de fechas actualizando la tabla', async () => {
    const user = userEvent.setup()
    setupApiMocks()
    render(<Movimientos />)
    await waitForMovimientosLoaded()

    const selectTipo = screen.getByLabelText('Tipo de movimiento')
    await user.selectOptions(selectTipo, 'SALIDA')
    await user.click(screen.getByRole('button', { name: /^Buscar$/i }))

    expect(await screen.findByText('#2')).toBeInTheDocument()
    expect(screen.queryByText('#1')).not.toBeInTheDocument()
    expect(screen.queryByText('#3')).not.toBeInTheDocument()

    await user.selectOptions(selectTipo, '')
    const inputFechaDesde = screen.getByLabelText('Fecha desde')
    const inputFechaHasta = screen.getByLabelText('Fecha hasta')
    fireEvent.change(inputFechaDesde, { target: { value: '2026-03-12' } })
    fireEvent.change(inputFechaHasta, { target: { value: '2026-03-18' } })
    await user.click(screen.getByRole('button', { name: /^Buscar$/i }))

    expect(await screen.findByText('#2')).toBeInTheDocument()
    expect(screen.queryByText('#1')).not.toBeInTheDocument()
    expect(screen.queryByText('#3')).not.toBeInTheDocument()
  })

  it('restablece todos los filtros con el botón Limpiar filtros', async () => {
    const user = userEvent.setup()
    setupApiMocks()
    render(<Movimientos />)
    await waitForMovimientosLoaded()

    const inputFechaDesde = screen.getByLabelText('Fecha desde')
    fireEvent.change(inputFechaDesde, { target: { value: '2026-03-01' } })
    const selectTipo = screen.getByLabelText('Tipo de movimiento')
    await user.selectOptions(selectTipo, 'SALIDA')
    await user.click(screen.getByRole('button', { name: /^Buscar$/i }))

    await user.click(screen.getByRole('button', { name: /limpiar filtros/i }))

    expect(inputFechaDesde).toHaveValue('')
    expect(selectTipo).toHaveValue('')
    expect(await screen.findByText('#1')).toBeInTheDocument()
    expect(screen.getByText('#2')).toBeInTheDocument()
    expect(screen.getByText('#3')).toBeInTheDocument()
  })

  it('permite navegar de página y cambiar el límite de registros por página', async () => {
    const user = userEvent.setup()
    setupApiMocks({
      meta: { total: 25, lastPage: 3 },
    })
    render(<Movimientos />)
    await waitForMovimientosLoaded()

    const botonSiguiente = screen.getByRole('button', { name: /siguiente/i })
    await user.click(botonSiguiente)

    const selectLimit = screen.getByDisplayValue('10')
    await user.selectOptions(selectLimit, '20')

    expect(api.get).toHaveBeenCalledWith(
      '/movimientos',
      expect.objectContaining({ params: { page: 2, limit: 10 } })
    )
    expect(api.get).toHaveBeenCalledWith(
      '/movimientos',
      expect.objectContaining({ params: { page: 1, limit: 20 } })
    )
  })

  it('permite registrar un nuevo movimiento de INGRESO exitosamente desde el modal', async () => {
    const user = userEvent.setup()
    setupApiMocks()
    api.post.mockResolvedValueOnce({
      data: { id_movimiento: 99, tipo: 'INGRESO', cantidad: 4 },
    })

    render(<Movimientos />)
    await waitForMovimientosLoaded()

    await user.click(screen.getByRole('button', { name: /registrar movimiento/i }))
    expect(screen.getByRole('dialog')).toHaveAttribute('aria-modal', 'true')
    const modal = screen.getByRole('heading', { name: /registrar movimiento/i }).closest('.fixed')

    const modalMarca = within(modal).getByPlaceholderText('Ej: Nike, Adidas...')
    await user.click(modalMarca)
    await user.click(await screen.findByText('Nike'))

    const modalModelo = within(modal).getByPlaceholderText('Buscar modelo por nombre...')
    await user.click(modalModelo)
    await user.click(await screen.findByText('Air Max 90 - Nike'))
    await within(modal).findByRole('option', { name: /Talle 42/i })

    const modalSelectTalle = within(modal).getByRole('combobox', { name: /talle/i })
    await user.selectOptions(modalSelectTalle, '102')

    await user.click(within(modal).getByRole('button', { name: /egreso/i }))
    await user.click(within(modal).getByRole('button', { name: /ingreso/i }))

    const inputCantidad = within(modal).getByLabelText(/cantidad/i)
    await user.clear(inputCantidad)
    await user.type(inputCantidad, '4')

    const inputObs = within(modal).getByPlaceholderText(/reposición de mercadería/i)
    await user.type(inputObs, 'Lote de prueba fábrica')

    await user.click(within(modal).getByRole('button', { name: /^registrar movimiento$/i }))

    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith('/movimientos', {
        id_inventario: 102,
        tipo: 'INGRESO',
        cantidad: 4,
        observacion: 'Lote de prueba fábrica',
      })
    })

    expect(
      await screen.findByText('Movimiento de ingreso (+) registrado con éxito.')
    ).toBeInTheDocument()
  })

  it('permite registrar un movimiento de SALIDA exitosamente desde el modal', async () => {
    const user = userEvent.setup()
    setupApiMocks()
    api.post.mockResolvedValueOnce({
      data: { id_movimiento: 100, tipo: 'SALIDA', cantidad: 2 },
    })

    render(<Movimientos />)
    await waitForMovimientosLoaded()

    await user.click(screen.getByRole('button', { name: /registrar movimiento/i }))
    const modal = screen.getByRole('heading', { name: /registrar movimiento/i }).closest('.fixed')

    const modalCat = within(modal).getByPlaceholderText('Ej: Running, Casual...')
    await user.click(modalCat)
    const dropdownItem = await within(modal).findByText('Running', { selector: 'span.truncate' })
    await user.click(dropdownItem)

    const modalModelo = within(modal).getByPlaceholderText('Buscar modelo por nombre...')
    await user.click(modalModelo)
    await user.click(await screen.findByText('Air Max 90 - Nike'))
    await within(modal).findByRole('option', { name: /Talle 42/i })

    await user.click(within(modal).getByRole('button', { name: /egreso/i }))

    const inputCantidad = within(modal).getByLabelText(/cantidad/i)
    await user.clear(inputCantidad)
    await user.type(inputCantidad, '2')

    await user.click(within(modal).getByRole('button', { name: /^registrar movimiento$/i }))

    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith('/movimientos', {
        id_inventario: 101,
        tipo: 'SALIDA',
        cantidad: 2,
        observacion: undefined,
      })
    })

    expect(
      await screen.findByText('Movimiento de salida (-) registrado con éxito.')
    ).toBeInTheDocument()
  })

  it('muestra errores de validación en el modal por campos requeridos y modelo inválido', async () => {
    const user = userEvent.setup()
    setupApiMocks()
    render(<Movimientos />)
    await waitForMovimientosLoaded()

    await user.click(screen.getByRole('button', { name: /registrar movimiento/i }))
    const modal = screen.getByRole('heading', { name: /registrar movimiento/i }).closest('.fixed')

    await user.click(within(modal).getByRole('button', { name: /^registrar movimiento$/i }))

    expect(
      await screen.findByText('Faltan completar campos obligatorios')
    ).toBeInTheDocument()

    const modalMarca = within(modal).getByPlaceholderText('Ej: Nike, Adidas...')
    await user.click(modalMarca)
    await user.click(await screen.findByText('Nike'))

    const modalModelo = within(modal).getByPlaceholderText('Buscar modelo por nombre...')
    await user.type(modalModelo, 'Texto sin seleccionar')
    await user.click(within(modal).getByRole('button', { name: /^registrar movimiento$/i }))

    expect(
      await screen.findByText('Debés seleccionar un modelo válido de la lista.')
    ).toBeInTheDocument()
  })

  it('valida que la cantidad en el modal sea un número entero, positivo y no supere el stock en salida', async () => {
    const user = userEvent.setup()
    setupApiMocks()
    render(<Movimientos />)
    await waitForMovimientosLoaded()

    await user.click(screen.getByRole('button', { name: /registrar movimiento/i }))
    const modal = screen.getByRole('heading', { name: /registrar movimiento/i }).closest('.fixed')

    const modalMarca = within(modal).getByPlaceholderText('Ej: Nike, Adidas...')
    await user.click(modalMarca)
    await user.click(await screen.findByText('Nike'))

    const modalModelo = within(modal).getByPlaceholderText('Buscar modelo por nombre...')
    await user.click(modalModelo)
    await user.click(await screen.findByText('Air Max 90 - Nike'))
    await within(modal).findByRole('option', { name: /Talle 42/i })

    const inputCantidad = within(modal).getByLabelText(/cantidad/i)

    await user.clear(inputCantidad)
    await user.click(within(modal).getByRole('button', { name: /^registrar movimiento$/i }))
    expect(
      await screen.findByText('Faltan completar campos obligatorios')
    ).toBeInTheDocument()

    await user.type(inputCantidad, '-5')
    await user.click(within(modal).getByRole('button', { name: /^registrar movimiento$/i }))
    expect(await screen.findByText('No se permiten números negativos.')).toBeInTheDocument()

    await user.clear(inputCantidad)
    await user.type(inputCantidad, '0')
    await user.click(within(modal).getByRole('button', { name: /^registrar movimiento$/i }))
    expect(await screen.findByText('La cantidad debe ser mayor a 0.')).toBeInTheDocument()

    await user.clear(inputCantidad)
    await user.type(inputCantidad, '3.5')
    await user.click(within(modal).getByRole('button', { name: /^registrar movimiento$/i }))
    expect(await screen.findByText('La cantidad debe ser un número entero.')).toBeInTheDocument()

    await user.click(within(modal).getByRole('button', { name: /egreso/i }))
    await user.clear(inputCantidad)
    await user.type(inputCantidad, '15')
    await user.click(within(modal).getByRole('button', { name: /^registrar movimiento$/i }))

    expect(
      await screen.findByText('Supera el stock disponible (10 un.).')
    ).toBeInTheDocument()
  })

  it('valida que la observación no supere los 50 caracteres', async () => {
    const user = userEvent.setup()
    setupApiMocks()
    render(<Movimientos />)
    await waitForMovimientosLoaded()

    await user.click(screen.getByRole('button', { name: /registrar movimiento/i }))
    const modal = screen.getByRole('heading', { name: /registrar movimiento/i }).closest('.fixed')

    const modalMarca = within(modal).getByPlaceholderText('Ej: Nike, Adidas...')
    await user.click(modalMarca)
    await user.click(await screen.findByText('Nike'))

    const modalModelo = within(modal).getByPlaceholderText('Buscar modelo por nombre...')
    await user.click(modalModelo)
    await user.click(await screen.findByText('Air Max 90 - Nike'))
    await within(modal).findByRole('option', { name: /Talle 42/i })

    const inputObs = within(modal).getByPlaceholderText(/reposición de mercadería/i)
    fireEvent.change(inputObs, {
      target: {
        value: 'Esta es una observación extremadamente larga que supera los 50 caracteres permitidos',
      },
    })

    await user.click(within(modal).getByRole('button', { name: /^registrar movimiento$/i }))

    expect(
      await screen.findByText('La observación no puede superar los 50 caracteres.')
    ).toBeInTheDocument()

    fireEvent.change(inputObs, { target: { value: 'Texto corto corregido' } })

    expect(
      screen.queryByText('La observación no puede superar los 50 caracteres.')
    ).not.toBeInTheDocument()
  })

  it('muestra mensaje de error si la API rechaza el registro del movimiento', async () => {
    const user = userEvent.setup()
    setupApiMocks()
    api.post.mockRejectedValueOnce({
      response: {
        data: {
          message: ['El inventario seleccionado no posee suficiente stock.'],
        },
      },
    })

    render(<Movimientos />)
    await waitForMovimientosLoaded()

    await user.click(screen.getByRole('button', { name: /registrar movimiento/i }))
    const modal = screen.getByRole('heading', { name: /registrar movimiento/i }).closest('.fixed')

    const modalMarca = within(modal).getByPlaceholderText('Ej: Nike, Adidas...')
    await user.click(modalMarca)
    await user.click(await screen.findByText('Nike'))

    const modalModelo = within(modal).getByPlaceholderText('Buscar modelo por nombre...')
    await user.click(modalModelo)
    await user.click(await screen.findByText('Air Max 90 - Nike'))
    await within(modal).findByRole('option', { name: /Talle 42/i })

    await user.click(within(modal).getByRole('button', { name: /^registrar movimiento$/i }))

    expect(
      await screen.findByText('El inventario seleccionado no posee suficiente stock.')
    ).toBeInTheDocument()
  })

  it('permite cerrar el modal de registrar movimiento sin guardar (Cancelar, cruz, Escape y backdrop)', async () => {
    const user = userEvent.setup()
    setupApiMocks()
    render(<Movimientos />)
    await waitForMovimientosLoaded()

    await user.click(screen.getByRole('button', { name: /registrar movimiento/i }))
    await user.click(screen.getByRole('button', { name: /cancelar/i }))
    expect(
      screen.queryByRole('heading', { name: /registrar movimiento/i })
    ).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /registrar movimiento/i }))
    await user.click(screen.getByLabelText('Cerrar modal'))
    expect(
      screen.queryByRole('heading', { name: /registrar movimiento/i })
    ).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /registrar movimiento/i }))
    await user.keyboard('{Escape}')
    expect(
      screen.queryByRole('heading', { name: /registrar movimiento/i })
    ).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /registrar movimiento/i }))
    const backdrop = screen
      .getByRole('heading', { name: /registrar movimiento/i })
      .closest('.fixed')
    fireEvent.click(backdrop)
    expect(
      screen.queryByRole('heading', { name: /registrar movimiento/i })
    ).not.toBeInTheDocument()
  })

  it('muestra aviso en el modal cuando un modelo seleccionado no posee talles registrados', async () => {
    const user = userEvent.setup()
    setupApiMocks()
    render(<Movimientos />)
    await waitForMovimientosLoaded()

    await user.click(screen.getByRole('button', { name: /registrar movimiento/i }))
    const modal = screen.getByRole('heading', { name: /registrar movimiento/i }).closest('.fixed')

    const modalMarca = within(modal).getByPlaceholderText('Ej: Nike, Adidas...')
    await user.click(modalMarca)
    await user.click(await screen.findByText('Adidas'))

    const modalModelo = within(modal).getByPlaceholderText('Buscar modelo por nombre...')
    await user.click(modalModelo)
    await user.click(await screen.findByText('Stan Smith - Adidas'))

    expect(await screen.findByText(/Sin talles creados en/i)).toBeInTheDocument()
    expect(screen.getByText('Sin talles registrados')).toBeInTheDocument()
  })

  it('muestra mensaje de error en el modal al fallar la consulta de talles del modelo seleccionado', async () => {
    const user = userEvent.setup()
    setupApiMocks()
    api.get.mockImplementation((url) => {
      if (url.includes('/marcas')) {
        return Promise.resolve({ data: mockMarcas })
      }
      if (url.includes('/zapatos')) {
        return Promise.resolve({ data: { data: mockZapatos, meta: { total: 4, lastPage: 1 } } })
      }
      if (url.startsWith('/stock/modelo/')) {
        return Promise.reject(new Error('Fallo al obtener talles'))
      }
      return Promise.resolve({ data: { data: mockMovimientos, meta: { total: 3, lastPage: 1 } } })
    })

    render(<Movimientos />)
    await waitForMovimientosLoaded()

    await user.click(screen.getByRole('button', { name: /registrar movimiento/i }))
    const modal = screen.getByRole('heading', { name: /registrar movimiento/i }).closest('.fixed')

    const modalMarca = within(modal).getByPlaceholderText('Ej: Nike, Adidas...')
    await user.click(modalMarca)
    await user.click(await screen.findByText('Nike'))

    const modalModelo = within(modal).getByPlaceholderText('Buscar modelo por nombre...')
    await user.click(modalModelo)
    await user.click(await screen.findByText('Air Max 90 - Nike'))

    expect(
      await screen.findByText('No se pudieron cargar los talles del modelo seleccionado.')
    ).toBeInTheDocument()
  })

  it('permite cerrar el toast de notificación haciendo clic en la cruz', async () => {
    const user = userEvent.setup()
    setupApiMocks()
    api.post.mockResolvedValueOnce({ data: { id_movimiento: 101 } })

    render(<Movimientos />)
    await waitForMovimientosLoaded()

    await user.click(screen.getByRole('button', { name: /registrar movimiento/i }))
    const modal = screen.getByRole('heading', { name: /registrar movimiento/i }).closest('.fixed')

    const modalMarca = within(modal).getByPlaceholderText('Ej: Nike, Adidas...')
    await user.click(modalMarca)
    await user.click(await screen.findByText('Nike'))

    const modalModelo = within(modal).getByPlaceholderText('Buscar modelo por nombre...')
    await user.click(modalModelo)
    await user.click(await screen.findByText('Air Max 90 - Nike'))
    await within(modal).findByRole('option', { name: /Talle 42/i })

    await user.click(within(modal).getByRole('button', { name: /^registrar movimiento$/i }))

    expect(
      await screen.findByText('Movimiento de ingreso (+) registrado con éxito.')
    ).toBeInTheDocument()

    await user.click(screen.getByLabelText('Cerrar notificación'))

    expect(
      screen.queryByText('Movimiento de ingreso (+) registrado con éxito.')
    ).not.toBeInTheDocument()
  })

  it('formatea correctamente fechas y talles en casos límite y atípicos', async () => {
    setupApiMocks({
      movimientos: [
        {
          id_movimiento: 90,
          tipo: 'INGRESO',
          cantidad: 1,
          fecha_hora: 'fecha-invalida',
          observacion: 'Talle no numérico',
          inventario_talles: {
            id_inventario: 901,
            id_modelo: 777,
            talle: 'Unico',
            modelos_zapatos: null,
          },
        },
        {
          id_movimiento: 91,
          tipo: 'SALIDA',
          cantidad: 1,
          fecha_hora: null,
          observacion: 'Talle nulo',
          inventario_talles: {
            id_inventario: 902,
            id_modelo: null,
            talle: null,
            modelos_zapatos: {
              nombre_modelo: 'Modelo Fallback',
              marcas: null,
              categorias: null,
            },
          },
        },
      ],
    })

    render(<Movimientos />)

    expect(await screen.findByText('Talle Unico')).toBeInTheDocument()
    expect(screen.getByText('fecha-invalida')).toBeInTheDocument()
    expect(screen.getByText('Modelo #777')).toBeInTheDocument()

    expect(screen.getByText('Talle —')).toBeInTheDocument()
    expect(screen.getByText('Modelo Fallback')).toBeInTheDocument()
  })

  it('gestiona la selección y limpieza de campos en la barra de búsqueda y en el modal', async () => {
    const user = userEvent.setup()
    setupApiMocks()
    render(<Movimientos />)
    await waitForMovimientosLoaded()

    const inputMarca = screen.getByPlaceholderText('Ej: Nike, Puma...')
    await user.type(inputMarca, 'Texto Marca')
    await user.clear(inputMarca)

    const inputCat = screen.getByPlaceholderText('Ej: Running, Casual...')
    await user.type(inputCat, 'Texto Categoria')
    await user.clear(inputCat)

    await user.click(screen.getByRole('button', { name: /registrar movimiento/i }))
    const modal = screen.getByRole('heading', { name: /registrar movimiento/i }).closest('.fixed')

    const modalMarca = within(modal).getByPlaceholderText('Ej: Nike, Adidas...')
    await user.type(modalMarca, 'Marca Test')
    await user.clear(modalMarca)

    const modalCat = within(modal).getByPlaceholderText('Ej: Running, Casual...')
    await user.type(modalCat, 'Cat Test')
    await user.clear(modalCat)

    await user.click(within(modal).getByRole('button', { name: /cancelar/i }))

    expect(inputMarca).toHaveValue('')
    expect(inputCat).toHaveValue('')
    expect(
      screen.queryByRole('heading', { name: /registrar movimiento/i })
    ).not.toBeInTheDocument()
  })

  it('muestra mensaje de error si falla una consulta de fetchMovimientos posterior', async () => {
    const user = userEvent.setup()
    setupApiMocks()
    render(<Movimientos />)
    await waitForMovimientosLoaded()

    api.get.mockRejectedValueOnce({
      response: { data: { message: 'Fallo al consultar movimientos' } },
    })

    await user.click(screen.getByRole('button', { name: /^Buscar$/i }))

    expect(
      await screen.findByText('Fallo al consultar movimientos')
    ).toBeInTheDocument()
  })

  it('en Ingreso filtra solo activos y en Egreso permite vender marcas, categorías y modelos inactivos limpiándolos al volver a Ingreso', async () => {
    const user = userEvent.setup()
    const marcasConInactiva = [
      { id_marca: 1, nombre_marca: 'Nike', activa: false },
      { id_marca: 2, nombre_marca: 'Adidas', activa: true },
    ]
    const categoriasConInactiva = [
      { id_categoria: 10, nombre_categoria: 'Running', activa: true },
      { id_categoria: 20, nombre_categoria: 'Temporada Vieja', activa: false },
    ]
    const zapatosConInactivo = [
      {
        id_modelo: 1,
        nombre_modelo: 'Air Max 90',
        id_marca: 1,
        id_categoria: 10,
        activo: true,
        marca_activa: false,
        categoria_activa: true,
        marcas: { id_marca: 1, nombre_marca: 'Nike' },
        categorias: { id_categoria: 10, nombre_categoria: 'Running' },
      },
      {
        id_modelo: 2,
        nombre_modelo: 'Superstar',
        id_marca: 2,
        id_categoria: 10,
        activo: true,
        marca_activa: true,
        categoria_activa: true,
        marcas: { id_marca: 2, nombre_marca: 'Adidas' },
        categorias: { id_categoria: 10, nombre_categoria: 'Running' },
      },
    ]

    setupApiMocks({
      marcas: marcasConInactiva,
      categorias: categoriasConInactiva,
      zapatos: zapatosConInactivo,
    })
    api.post.mockResolvedValueOnce({
      data: { id_movimiento: 200, tipo: 'SALIDA', cantidad: 1 },
    })

    render(<Movimientos />)
    await waitForMovimientosLoaded()

    await user.click(screen.getByRole('button', { name: /registrar movimiento/i }))
    const modal = screen.getByRole('heading', { name: /registrar movimiento/i }).closest('.fixed')

    const modalMarca = within(modal).getByPlaceholderText('Ej: Nike, Adidas...')
    const modalCat = within(modal).getByPlaceholderText('Ej: Running, Casual...')

    // 1. En modo Ingreso (por defecto), consulta solo marcas, categorías y modelos activos
    api.get.mockClear()
    await user.click(modalMarca)
    await within(modal).findByText('Adidas')
    expect(within(modal).queryByText(/Nike/)).not.toBeInTheDocument()
    expect(api.get).toHaveBeenCalledWith(
      '/marcas',
      expect.objectContaining({ params: expect.objectContaining({ activa: true }) })
    )

    await user.click(modalCat)
    await within(modal).findByText('Running', { selector: 'span.truncate' })
    expect(within(modal).queryByText(/Temporada Vieja/)).not.toBeInTheDocument()
    expect(api.get).toHaveBeenCalledWith(
      '/categorias',
      expect.objectContaining({ params: expect.objectContaining({ activa: true }) })
    )

    await user.click(within(modal).getByText('Running', { selector: 'span.truncate' }))
    const modalModelo = within(modal).getByPlaceholderText('Buscar modelo por nombre...')
    await user.click(modalModelo)
    await within(modal).findByText('Superstar - Adidas')
    expect(api.get).toHaveBeenCalledWith(
      '/zapatos',
      expect.objectContaining({ params: expect.objectContaining({ activo: true }) })
    )

    // 2. Al cambiar a Egreso (SALIDA), incluye inactivos con su etiqueta y sin filtro activa/activo
    await user.click(within(modal).getByRole('button', { name: /egreso/i }))
    expect(
      within(modal).getByText(/incluye marcas, categorías y modelos inactivos/i)
    ).toBeInTheDocument()

    api.get.mockClear()
    await user.click(modalMarca)
    await within(modal).findByText('Nike (Inactiva)')
    const llamadaMarcasSalida = api.get.mock.calls.find(([url]) => url === '/marcas')
    expect(llamadaMarcasSalida?.[1]?.params?.activa).toBeUndefined()

    await user.click(within(modal).getByText('Nike (Inactiva)'))
    await user.click(modalModelo)
    await within(modal).findByText('Air Max 90 - Nike (Inactivo)')
    const llamadaZapatosSalida = api.get.mock.calls.find(([url]) => url === '/zapatos')
    expect(llamadaZapatosSalida?.[1]?.params?.activo).toBeUndefined()

    await user.click(within(modal).getByText('Air Max 90 - Nike (Inactivo)'))
    await within(modal).findByRole('option', { name: /Talle 42/i })

    // 3. Si vuelve a Ingreso con marca y modelo inactivos seleccionados, se limpian automáticamente
    await user.click(within(modal).getByRole('button', { name: /ingreso/i }))
    expect(modalMarca).toHaveValue('')
    expect(modalModelo).toHaveValue('')

    // 4. Vuelve a Egreso y registra la SALIDA exitosamente sobre el modelo de marca inactiva
    await user.click(within(modal).getByRole('button', { name: /egreso/i }))
    await user.click(modalMarca)
    await user.click(await within(modal).findByText('Nike (Inactiva)'))
    await user.click(within(modal).getByPlaceholderText('Buscar modelo por nombre...'))
    await user.click(await within(modal).findByText('Air Max 90 - Nike (Inactivo)'))
    await within(modal).findByRole('option', { name: /Talle 42/i })

    await user.click(within(modal).getByRole('button', { name: /^registrar movimiento$/i }))

    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith('/movimientos', {
        id_inventario: 101,
        tipo: 'SALIDA',
        cantidad: 1,
        observacion: undefined,
      })
    })
  })
})
