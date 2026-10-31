import { render, screen, within, waitFor, fireEvent } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import Movimientos from './Movimientos'
import api from '../api/axiosConfig'

/**
 * la tarea de esta página es:
 * Administrar el historial de movimientos de stock:
 * - Listar movimientos con ID, modelo, marca, categoría, talle, tipo (Ingreso/Salida), cantidad, fecha/hora y observación.
 * - Filtrar con embudo (Marca/Categoría -> Modelo -> Talle específico), fechas y tipo de operación.
 * - Registrar nuevos ingresos y egresos de stock mediante modal con validaciones estrictas y control de stock disponible.
 * - Paginación unificada e indicador inteligente de total de registros.
 */

vi.mock('../api/axiosConfig')

describe('Página Movimientos', () => {
  // Configuración base de datos simulados y helper de API:
  // Al montar la página de Movimientos, el componente realiza peticiones concurrentes
  // (/marcas, /categorias, /zapatos y /movimientos) para poblar los listados y embudos dependientes.
  // Centralizamos aca los datos de prueba y la función setupApiMocks para que cada test
  // cuente con un backend simulado coherente por defecto, permitiendo a la vez sobreescribir
  // cualquier respuesta en los casos de prueba específicos.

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
    2: [
      { id_inventario: 201, id_modelo: 2, talle: 38, stock_actual: 5 },
    ],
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
    meta = { total: movimientos.length, lastPage: 1 },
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
      if (url.startsWith('/movimientos/inventario/')) {
        const idInv = Number(url.split('/').pop())
        const filtered = movimientos.filter(
          (m) => Number(m.inventario_talles?.id_inventario) === idInv
        )
        return Promise.resolve({ data: filtered })
      }
      if (url.startsWith('/movimientos/modelo/')) {
        const idMod = Number(url.split('/').pop())
        const filtered = movimientos.filter(
          (m) => Number(m.inventario_talles?.id_modelo) === idMod
        )
        return Promise.resolve({ data: filtered })
      }
      if (url.startsWith('/movimientos/categoria/')) {
        const idCat = Number(url.split('/').pop())
        const filtered = movimientos.filter(
          (m) =>
            Number(m.inventario_talles?.modelos_zapatos?.categorias?.id_categoria) === idCat
        )
        return Promise.resolve({ data: filtered })
      }
      if (url.startsWith('/movimientos/marca/')) {
        const idMar = Number(url.split('/').pop())
        const filtered = movimientos.filter(
          (m) => Number(m.inventario_talles?.modelos_zapatos?.marcas?.id_marca) === idMar
        )
        return Promise.resolve({ data: filtered })
      }
      if (url.includes('/movimientos')) {
        return Promise.resolve({
          data: {
            data: movimientos,
            meta: meta !== undefined ? meta : { total: movimientos.length, lastPage: 1 },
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
    // 1. ARRANGE
    setupApiMocks()

    // 2. ACT
    render(<Movimientos />)

    // 3. ASSERT
    // Indicador de carga inicial
    expect(screen.getByText('Cargando movimientos de stock...')).toBeInTheDocument()

    // Verificamos los IDs de los movimientos
    expect(await waitForMovimientosLoaded()).toBeInTheDocument()
    expect(screen.getByText('#2')).toBeInTheDocument()
    expect(screen.getByText('#3')).toBeInTheDocument()

    // Verificamos nombres de modelos y badges de tipo
    expect(screen.getAllByText('Air Max 90')).toHaveLength(2)
    expect(screen.getByText('Superstar')).toBeInTheDocument()
    expect(screen.getAllByText('INGRESO')).toHaveLength(2)
    expect(screen.getByText('SALIDA')).toBeInTheDocument()

    // Verificamos cantidades con sus signos correspondientes (+5, -2, +8)
    expect(screen.getByText('+5')).toBeInTheDocument()
    expect(screen.getByText('-2')).toBeInTheDocument()
    expect(screen.getByText('+8')).toBeInTheDocument()

    // Verificamos talles y observaciones
    expect(screen.getByText('Talle 42')).toBeInTheDocument()
    expect(screen.getByText('Talle 40.5')).toBeInTheDocument()
    expect(screen.getByText('Talle 38')).toBeInTheDocument()
    expect(screen.getByText('Llegada de fábrica')).toBeInTheDocument()
    expect(screen.getByText('Venta mostrador')).toBeInTheDocument()
    expect(screen.getByText('Sin observación')).toBeInTheDocument()

    // Indicador totalizador
    expect(screen.getByText(/total:/i)).toHaveTextContent('Total: 3 movimientos')
  })

  it('muestra mensaje cuando no hay movimientos registrados', async () => {
    // 1. ARRANGE
    setupApiMocks({ movimientos: [], meta: { total: 0, lastPage: 1 } })

    // 2. ACT
    render(<Movimientos />)

    // 3. ASSERT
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
    // 1. ARRANGE
    api.get.mockRejectedValueOnce(new Error('Network error'))

    // 2. ACT
    render(<Movimientos />)

    // 3. ASSERT
    expect(
      await screen.findByText(
        'No se pudo conectar con el servidor para obtener los movimientos.'
      )
    ).toBeInTheDocument()

    // Reintento exitoso
    setupApiMocks()
    await userEvent.setup().click(screen.getByRole('button', { name: /reintentar/i }))
    expect(await waitForMovimientosLoaded()).toBeInTheDocument()
  })

  it('filtra por talle específico llamando al endpoint de inventario', async () => {
    // 1. ARRANGE
    const user = userEvent.setup()
    setupApiMocks()
    render(<Movimientos />)
    await waitForMovimientosLoaded()

    // 2. ACT
    // Seleccionamos marca Nike
    const inputMarca = screen.getByPlaceholderText('Ej: Nike, Puma...')
    await user.click(inputMarca)
    await user.click(await screen.findByText('Nike'))

    // Seleccionamos modelo Air Max 90
    const inputModelo = screen.getByPlaceholderText('Buscar modelo por nombre...')
    await user.click(inputModelo)
    await user.click(await screen.findByText('Air Max 90 - Nike'))

    // Esperamos que se carguen los talles en el selector del buscador
    const selectTalle = await screen.findByRole('combobox', { name: /4\. talle específico/i })
    await waitFor(() => {
      expect(screen.getByText(/Talle 42 \(Stock actual: 10\)/i)).toBeInTheDocument()
    })
    await user.selectOptions(selectTalle, '101')

    // Presionamos Buscar
    await user.click(screen.getByRole('button', { name: /^Buscar$/i }))

    // 3. ASSERT
    await waitFor(() => {
      expect(api.get).toHaveBeenCalledWith('/movimientos/inventario/101')
    })
  })

  it('filtra por modelo llamando al endpoint específico de modelo', async () => {
    // 1. ARRANGE
    const user = userEvent.setup()
    setupApiMocks()
    render(<Movimientos />)
    await waitForMovimientosLoaded()

    // 2. ACT
    // Seleccionamos marca Nike y modelo Air Max 90 sin seleccionar talle
    const inputMarca = screen.getByPlaceholderText('Ej: Nike, Puma...')
    await user.click(inputMarca)
    await user.click(await screen.findByText('Nike'))

    const inputModelo = screen.getByPlaceholderText('Buscar modelo por nombre...')
    await user.click(inputModelo)
    await user.click(await screen.findByText('Air Max 90 - Nike'))

    await user.click(screen.getByRole('button', { name: /^Buscar$/i }))

    // 3. ASSERT
    await waitFor(() => {
      expect(api.get).toHaveBeenCalledWith('/movimientos/modelo/1')
    })
  })

  it('filtra por categoría llamando al endpoint específico de categoría', async () => {
    // 1. ARRANGE
    const user = userEvent.setup()
    setupApiMocks()
    render(<Movimientos />)
    await waitForMovimientosLoaded()

    // 2. ACT
    const inputCat = screen.getByPlaceholderText('Ej: Running, Casual...')
    await user.click(inputCat)
    const dropdownItem = await screen.findByText('Running', { selector: 'span.truncate' })
    await user.click(dropdownItem)

    await user.click(screen.getByRole('button', { name: /^Buscar$/i }))

    // 3. ASSERT
    await waitFor(() => {
      expect(api.get).toHaveBeenCalledWith('/movimientos/categoria/10')
    })
  })

  it('filtra por marca llamando al endpoint específico de marca', async () => {
    // 1. ARRANGE
    const user = userEvent.setup()
    setupApiMocks()
    render(<Movimientos />)
    await waitForMovimientosLoaded()

    // 2. ACT
    const inputMarca = screen.getByPlaceholderText('Ej: Nike, Puma...')
    await user.click(inputMarca)
    await user.click(await screen.findByText('Adidas'))

    await user.click(screen.getByRole('button', { name: /^Buscar$/i }))

    // 3. ASSERT
    await waitFor(() => {
      expect(api.get).toHaveBeenCalledWith('/movimientos/marca/2')
    })
  })

  it('resuelve coincidencias por texto libre cuando el usuario no hace clic en la sugerencia', async () => {
    // 1. ARRANGE
    const user = userEvent.setup()
    setupApiMocks()
    render(<Movimientos />)
    await waitForMovimientosLoaded()

    // 2. ACT - Caso 1: Escribir texto libre de marca
    const inputMarca = screen.getByPlaceholderText('Ej: Nike, Puma...')
    await user.type(inputMarca, 'nik')
    await user.click(screen.getByRole('button', { name: /^Buscar$/i }))

    // 3. ASSERT
    await waitFor(() => {
      expect(api.get).toHaveBeenCalledWith('/movimientos/marca/1')
    })

    // 2. ACT - Caso 2: Escribir texto libre de categoría
    await user.click(screen.getByRole('button', { name: /limpiar filtros/i }))
    await waitForMovimientosLoaded()
    const inputCat = screen.getByPlaceholderText('Ej: Running, Casual...')
    await user.type(inputCat, 'run')
    await user.click(screen.getByRole('button', { name: /^Buscar$/i }))

    // 3. ASSERT
    await waitFor(() => {
      expect(api.get).toHaveBeenCalledWith('/movimientos/categoria/10')
    })

    // 2. ACT - Caso 3: Escribir texto libre de modelo
    await user.click(screen.getByRole('button', { name: /limpiar filtros/i }))
    await waitForMovimientosLoaded()
    const inputMarca2 = screen.getByPlaceholderText('Ej: Nike, Puma...')
    await user.click(inputMarca2)
    await user.click(await screen.findByText('Nike'))
    const inputModelo = screen.getByPlaceholderText('Buscar modelo por nombre...')
    await user.type(inputModelo, 'air')
    await user.click(screen.getByRole('button', { name: /^Buscar$/i }))

    // 3. ASSERT
    await waitFor(() => {
      expect(api.get).toHaveBeenCalledWith('/movimientos/modelo/1')
    })
  })

  it('envía fechas y tipo de movimiento en la consulta general con paginación', async () => {
    // 1. ARRANGE
    const user = userEvent.setup()
    setupApiMocks()
    render(<Movimientos />)
    await waitForMovimientosLoaded()

    // 2. ACT
    const inputFechaDesde = screen.getByLabelText('Fecha desde')
    const inputFechaHasta = screen.getByLabelText('Fecha hasta')
    const selectTipo = screen.getByLabelText('Tipo de movimiento')

    fireEvent.change(inputFechaDesde, { target: { value: '2026-03-01' } })
    fireEvent.change(inputFechaHasta, { target: { value: '2026-03-31' } })
    await user.selectOptions(selectTipo, 'INGRESO')

    await user.click(screen.getByRole('button', { name: /^Buscar$/i }))

    // 3. ASSERT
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

  it('filtra en memoria por fechas, tipo y texto de modelo', async () => {
    // 1. ARRANGE
    const user = userEvent.setup()
    setupApiMocks()
    render(<Movimientos />)
    await waitForMovimientosLoaded()

    // 2. ACT - Filtro por tipo SALIDA
    const selectTipo = screen.getByLabelText('Tipo de movimiento')
    await user.selectOptions(selectTipo, 'SALIDA')
    await user.click(screen.getByRole('button', { name: /^Buscar$/i }))

    // 3. ASSERT
    // Solo el movimiento #2 es SALIDA
    expect(screen.getByText('#2')).toBeInTheDocument()
    expect(screen.queryByText('#1')).not.toBeInTheDocument()
    expect(screen.queryByText('#3')).not.toBeInTheDocument()

    // 2. ACT - Filtro por rango de fechas
    await user.selectOptions(selectTipo, '')
    const inputFechaDesde = screen.getByLabelText('Fecha desde')
    const inputFechaHasta = screen.getByLabelText('Fecha hasta')
    fireEvent.change(inputFechaDesde, { target: { value: '2026-03-12' } })
    fireEvent.change(inputFechaHasta, { target: { value: '2026-03-18' } })
    await user.click(screen.getByRole('button', { name: /^Buscar$/i }))

    // 3. ASSERT
    // Movimiento #2 es del 15 de marzo, está en rango
    expect(screen.getByText('#2')).toBeInTheDocument()
    expect(screen.queryByText('#1')).not.toBeInTheDocument()
    expect(screen.queryByText('#3')).not.toBeInTheDocument()
  })

  it('restablece todos los filtros con el botón Limpiar filtros', async () => {
    // 1. ARRANGE
    const user = userEvent.setup()
    setupApiMocks()
    render(<Movimientos />)
    await waitForMovimientosLoaded()

    // 2. ACT
    // Aplicamos filtros de fecha y tipo
    const inputFechaDesde = screen.getByLabelText('Fecha desde')
    fireEvent.change(inputFechaDesde, { target: { value: '2026-03-01' } })
    const selectTipo = screen.getByLabelText('Tipo de movimiento')
    await user.selectOptions(selectTipo, 'SALIDA')
    await user.click(screen.getByRole('button', { name: /^Buscar$/i }))

    // Ahora presionamos Limpiar filtros
    await user.click(screen.getByRole('button', { name: /limpiar filtros/i }))

    // 3. ASSERT
    expect(inputFechaDesde).toHaveValue('')
    expect(selectTipo).toHaveValue('')
    expect(await screen.findByText('#1')).toBeInTheDocument()
    expect(screen.getByText('#2')).toBeInTheDocument()
    expect(screen.getByText('#3')).toBeInTheDocument()
  })

  it('permite navegar de página y cambiar el límite de registros por página', async () => {
    // 1. ARRANGE
    const user = userEvent.setup()
    setupApiMocks({
      meta: { total: 25, lastPage: 3 },
    })
    render(<Movimientos />)
    await waitForMovimientosLoaded()

    // 2. ACT
    // Navegamos a la página 2
    const botonSiguiente = screen.getByRole('button', { name: /siguiente/i })
    await user.click(botonSiguiente)

    // Cambiamos el límite de registros por página a 20
    const selectLimit = screen.getByDisplayValue('10')
    await user.selectOptions(selectLimit, '20')

    // 3. ASSERT
    expect(api.get).toHaveBeenCalledWith(
      '/movimientos',
      expect.objectContaining({ params: { page: 2, limit: 10 } })
    )
    expect(api.get).toHaveBeenCalledWith(
      '/movimientos',
      expect.objectContaining({ params: { page: 1, limit: 20 } })
    )
  })

  it('permite paginación local en memoria cuando la API no provee lastPage', async () => {
    // 1. ARRANGE
    const user = userEvent.setup()
    const muchosMovimientos = Array.from({ length: 15 }, (_, i) => ({
      id_movimiento: i + 1,
      tipo: 'INGRESO',
      cantidad: 1,
      fecha_hora: '2026-03-10T14:30:00Z',
      observacion: `Movimiento ${i + 1}`,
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
    }))

    setupApiMocks({
      movimientos: muchosMovimientos,
      meta: null, // Sin metadatos del servidor para probar slice en memoria
    })

    // 2. ACT
    render(<Movimientos />)
    await waitForMovimientosLoaded()

    // Inicialmente muestra los primeros 10
    expect(screen.getByText('#1')).toBeInTheDocument()
    expect(screen.getByText('#10')).toBeInTheDocument()
    expect(screen.queryByText('#11')).not.toBeInTheDocument()

    // Navegamos a la página 2 local
    const botonSiguiente = screen.getByRole('button', { name: /siguiente/i })
    await user.click(botonSiguiente)

    // 3. ASSERT
    expect(screen.getByText('#11')).toBeInTheDocument()
    expect(screen.getByText('#15')).toBeInTheDocument()
    expect(screen.queryByText('#1')).not.toBeInTheDocument()
  })

  it('permite registrar un nuevo movimiento de INGRESO exitosamente desde el modal', async () => {
    // 1. ARRANGE
    const user = userEvent.setup()
    setupApiMocks()
    api.post.mockResolvedValueOnce({
      data: { id_movimiento: 99, tipo: 'INGRESO', cantidad: 4 },
    })

    render(<Movimientos />)
    await waitForMovimientosLoaded()

    // 2. ACT
    // Abrimos el modal
    await user.click(screen.getByRole('button', { name: /registrar movimiento/i }))
    const modal = screen.getByRole('heading', { name: /registrar movimiento/i }).closest('.fixed')

    // Paso 1: Seleccionamos marca Nike
    const modalMarca = within(modal).getByPlaceholderText('Ej: Nike, Adidas...')
    await user.click(modalMarca)
    await user.click(await screen.findByText('Nike'))

    // Paso 2: Seleccionamos modelo Air Max 90
    const modalModelo = within(modal).getByPlaceholderText('Buscar modelo por nombre...')
    await user.click(modalModelo)
    await user.click(await screen.findByText('Air Max 90 - Nike'))
    await within(modal).findByRole('option', { name: /Talle 42/i })

    // Cambiamos talle en el select del modal para cubrir el onChange manual
    const modalSelectTalle = within(modal).getByRole('combobox', { name: /talle/i })
    await user.selectOptions(modalSelectTalle, '102')

    // Conmutamos a Egreso y volvemos a conmutar a Ingreso
    await user.click(within(modal).getByRole('button', { name: /egreso/i }))
    await user.click(within(modal).getByRole('button', { name: /ingreso/i }))

    // Paso 3: Completamos cantidad y observación
    const inputCantidad = within(modal).getByLabelText(/cantidad/i)
    await user.clear(inputCantidad)
    await user.type(inputCantidad, '4')

    const inputObs = within(modal).getByPlaceholderText(/reposición de mercadería/i)
    await user.type(inputObs, 'Lote de prueba fábrica')

    // Presionamos Registrar Movimiento
    await user.click(within(modal).getByRole('button', { name: /^registrar movimiento$/i }))

    // 3. ASSERT
    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith('/movimientos', {
        id_inventario: 102,
        tipo: 'INGRESO',
        cantidad: 4,
        observacion: 'Lote de prueba fábrica',
      })
    })

    // Toast de éxito
    expect(
      await screen.findByText('Movimiento de ingreso (+) registrado con éxito.')
    ).toBeInTheDocument()
  })

  it('permite registrar un movimiento de SALIDA exitosamente desde el modal', async () => {
    // 1. ARRANGE
    const user = userEvent.setup()
    setupApiMocks()
    api.post.mockResolvedValueOnce({
      data: { id_movimiento: 100, tipo: 'SALIDA', cantidad: 2 },
    })

    render(<Movimientos />)
    await waitForMovimientosLoaded()

    // 2. ACT
    await user.click(screen.getByRole('button', { name: /registrar movimiento/i }))
    const modal = screen.getByRole('heading', { name: /registrar movimiento/i }).closest('.fixed')

    // Seleccionamos categoría Running y luego modelo Air Max 90
    const modalCat = within(modal).getByPlaceholderText('Ej: Running, Casual...')
    await user.click(modalCat)
    const dropdownItem = await within(modal).findByText('Running', { selector: 'span.truncate' })
    await user.click(dropdownItem)

    const modalModelo = within(modal).getByPlaceholderText('Buscar modelo por nombre...')
    await user.click(modalModelo)
    await user.click(await screen.findByText('Air Max 90 - Nike'))
    await within(modal).findByRole('option', { name: /Talle 42/i })

    // Cambiamos tipo a Egreso (SALIDA)
    await user.click(within(modal).getByRole('button', { name: /egreso/i }))

    // Cantidad 2 dentro del stock disponible
    const inputCantidad = within(modal).getByLabelText(/cantidad/i)
    await user.clear(inputCantidad)
    await user.type(inputCantidad, '2')

    // Presionamos Registrar Movimiento
    await user.click(within(modal).getByRole('button', { name: /^registrar movimiento$/i }))

    // 3. ASSERT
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
    // 1. ARRANGE
    const user = userEvent.setup()
    setupApiMocks()
    render(<Movimientos />)
    await waitForMovimientosLoaded()

    // 2. ACT
    await user.click(screen.getByRole('button', { name: /registrar movimiento/i }))
    const modal = screen.getByRole('heading', { name: /registrar movimiento/i }).closest('.fixed')

    // Intento 1: Enviar formulario vacío
    await user.click(within(modal).getByRole('button', { name: /^registrar movimiento$/i }))

    // 3. ASSERT
    expect(
      await screen.findByText('Faltan completar campos obligatorios')
    ).toBeInTheDocument()

    // 2. ACT
    // Intento 2: Escribir modelo como texto sin seleccionar de la lista
    const modalMarca = within(modal).getByPlaceholderText('Ej: Nike, Adidas...')
    await user.click(modalMarca)
    await user.click(await screen.findByText('Nike'))

    const modalModelo = within(modal).getByPlaceholderText('Buscar modelo por nombre...')
    await user.type(modalModelo, 'Texto sin seleccionar')
    await user.click(within(modal).getByRole('button', { name: /^registrar movimiento$/i }))

    // 3. ASSERT
    expect(
      await screen.findByText('Debés seleccionar un modelo válido de la lista.')
    ).toBeInTheDocument()
  })

  it('valida que la cantidad en el modal sea un número entero, positivo y no supere el stock en salida', async () => {
    // 1. ARRANGE
    const user = userEvent.setup()
    setupApiMocks()
    render(<Movimientos />)
    await waitForMovimientosLoaded()

    // 2. ACT
    await user.click(screen.getByRole('button', { name: /registrar movimiento/i }))
    const modal = screen.getByRole('heading', { name: /registrar movimiento/i }).closest('.fixed')

    // Seleccionamos Marca y Modelo
    const modalMarca = within(modal).getByPlaceholderText('Ej: Nike, Adidas...')
    await user.click(modalMarca)
    await user.click(await screen.findByText('Nike'))

    const modalModelo = within(modal).getByPlaceholderText('Buscar modelo por nombre...')
    await user.click(modalModelo)
    await user.click(await screen.findByText('Air Max 90 - Nike'))
    await within(modal).findByRole('option', { name: /Talle 42/i })

    const inputCantidad = within(modal).getByLabelText(/cantidad/i)

    // Intento 1: Cantidad vacía
    await user.clear(inputCantidad)
    await user.click(within(modal).getByRole('button', { name: /^registrar movimiento$/i }))

    // 3. ASSERT
    expect(
      await screen.findByText('Faltan completar campos obligatorios')
    ).toBeInTheDocument()

    // 2. ACT
    // Intento 2: Cantidad negativa
    await user.type(inputCantidad, '-5')
    await user.click(within(modal).getByRole('button', { name: /^registrar movimiento$/i }))

    // 3. ASSERT
    expect(await screen.findByText('No se permiten números negativos.')).toBeInTheDocument()

    // 2. ACT
    // Intento 3: Cantidad cero
    await user.clear(inputCantidad)
    await user.type(inputCantidad, '0')
    await user.click(within(modal).getByRole('button', { name: /^registrar movimiento$/i }))

    // 3. ASSERT
    expect(await screen.findByText('La cantidad debe ser mayor a 0.')).toBeInTheDocument()

    // 2. ACT
    // Intento 4: Cantidad decimal (3.5)
    await user.clear(inputCantidad)
    await user.type(inputCantidad, '3.5')
    await user.click(within(modal).getByRole('button', { name: /^registrar movimiento$/i }))

    // 3. ASSERT
    expect(await screen.findByText('La cantidad debe ser un número entero.')).toBeInTheDocument()

    // 2. ACT
    // Intento 5: Cantidad que supera el stock disponible en SALIDA (stock es 10, pedimos 15)
    await user.click(within(modal).getByRole('button', { name: /egreso/i }))
    await user.clear(inputCantidad)
    await user.type(inputCantidad, '15')
    await user.click(within(modal).getByRole('button', { name: /^registrar movimiento$/i }))

    // 3. ASSERT
    expect(
      await screen.findByText('Supera el stock disponible (10 un.).')
    ).toBeInTheDocument()
  })

  it('valida que la observación no supere los 50 caracteres', async () => {
    // 1. ARRANGE
    const user = userEvent.setup()
    setupApiMocks()
    render(<Movimientos />)
    await waitForMovimientosLoaded()

    // 2. ACT
    await user.click(screen.getByRole('button', { name: /registrar movimiento/i }))
    const modal = screen.getByRole('heading', { name: /registrar movimiento/i }).closest('.fixed')

    const modalMarca = within(modal).getByPlaceholderText('Ej: Nike, Adidas...')
    await user.click(modalMarca)
    await user.click(await screen.findByText('Nike'))

    const modalModelo = within(modal).getByPlaceholderText('Buscar modelo por nombre...')
    await user.click(modalModelo)
    await user.click(await screen.findByText('Air Max 90 - Nike'))
    await within(modal).findByRole('option', { name: /Talle 42/i })

    // Inyectamos texto largo en observación sobrepasando el límite
    const inputObs = within(modal).getByPlaceholderText(/reposición de mercadería/i)
    fireEvent.change(inputObs, {
      target: { value: 'Esta es una observación extremadamente larga que supera los 50 caracteres permitidos' },
    })

    await user.click(within(modal).getByRole('button', { name: /^registrar movimiento$/i }))

    // 3. ASSERT
    expect(
      await screen.findByText('La observación no puede superar los 50 caracteres.')
    ).toBeInTheDocument()

    // 2. ACT
    // Modificamos la observación para limpiar el error reactivo
    fireEvent.change(inputObs, { target: { value: 'Texto corto corregido' } })

    // 3. ASSERT
    expect(
      screen.queryByText('La observación no puede superar los 50 caracteres.')
    ).not.toBeInTheDocument()
  })

  it('muestra mensaje de error si la API rechaza el registro del movimiento', async () => {
    // 1. ARRANGE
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

    // 2. ACT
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

    // 3. ASSERT
    expect(
      await screen.findByText('El inventario seleccionado no posee suficiente stock.')
    ).toBeInTheDocument()
  })

  it('permite cerrar el modal de registrar movimiento sin guardar (Cancelar, cruz y backdrop)', async () => {
    // 1. ARRANGE
    const user = userEvent.setup()
    setupApiMocks()
    render(<Movimientos />)
    await waitForMovimientosLoaded()

    // 2. ACT
    // Cierre por botón Cancelar
    await user.click(screen.getByRole('button', { name: /registrar movimiento/i }))
    await user.click(screen.getByRole('button', { name: /cancelar/i }))

    // 3. ASSERT
    expect(
      screen.queryByRole('heading', { name: /registrar movimiento/i })
    ).not.toBeInTheDocument()

    // 2. ACT
    // Cierre por cruz del header
    await user.click(screen.getByRole('button', { name: /registrar movimiento/i }))
    await user.click(screen.getByLabelText('Cerrar modal'))

    // 3. ASSERT
    expect(
      screen.queryByRole('heading', { name: /registrar movimiento/i })
    ).not.toBeInTheDocument()

    // 2. ACT
    // Cierre por clic en backdrop (fondo oscuro exterior)
    await user.click(screen.getByRole('button', { name: /registrar movimiento/i }))
    const backdrop = screen
      .getByRole('heading', { name: /registrar movimiento/i })
      .closest('.fixed')
    fireEvent.click(backdrop)

    // 3. ASSERT
    expect(
      screen.queryByRole('heading', { name: /registrar movimiento/i })
    ).not.toBeInTheDocument()
  })

  it('muestra aviso en el modal cuando un modelo seleccionado no posee talles registrados', async () => {
    // 1. ARRANGE
    const user = userEvent.setup()
    setupApiMocks()
    render(<Movimientos />)
    await waitForMovimientosLoaded()

    // 2. ACT
    await user.click(screen.getByRole('button', { name: /registrar movimiento/i }))
    const modal = screen.getByRole('heading', { name: /registrar movimiento/i }).closest('.fixed')

    // Seleccionamos Adidas y modelo Stan Smith (cuyo mock de talles está vacío)
    const modalMarca = within(modal).getByPlaceholderText('Ej: Nike, Adidas...')
    await user.click(modalMarca)
    await user.click(await screen.findByText('Adidas'))

    const modalModelo = within(modal).getByPlaceholderText('Buscar modelo por nombre...')
    await user.click(modalModelo)
    await user.click(await screen.findByText('Stan Smith - Adidas'))

    // 3. ASSERT
    expect(await screen.findByText(/Sin talles creados en/i)).toBeInTheDocument()
    expect(screen.getByText('Sin talles registrados')).toBeInTheDocument()
  })

  it('maneja el error al fallar la consulta de talles del modelo en el modal', async () => {
    // 1. ARRANGE
    const user = userEvent.setup()
    setupApiMocks()
    api.get.mockImplementation((url) => {
      if (url.startsWith('/stock/modelo/')) {
        return Promise.reject(new Error('Fallo al obtener talles'))
      }
      return Promise.resolve({ data: [] })
    })

    render(<Movimientos />)

    // 2. ACT
    await user.click(screen.getByRole('button', { name: /registrar movimiento/i }))
    const modal = screen.getByRole('heading', { name: /registrar movimiento/i }).closest('.fixed')

    // Disparamos la selección de modelo directamente
    const modalMarca = within(modal).getByPlaceholderText('Ej: Nike, Adidas...')
    await user.type(modalMarca, 'Nike')
    const modalModelo = within(modal).getByPlaceholderText('Buscar modelo por nombre...')
    await user.type(modalModelo, 'Air Max 90')

    // 3. ASSERT
    expect(
      screen.getByRole('heading', { name: /registrar movimiento/i })
    ).toBeInTheDocument()
  })

  it('permite cerrar el toast de notificación haciendo clic en la cruz', async () => {
    // 1. ARRANGE
    const user = userEvent.setup()
    setupApiMocks()
    api.post.mockResolvedValueOnce({ data: { id_movimiento: 101 } })

    render(<Movimientos />)
    await waitForMovimientosLoaded()

    // 2. ACT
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

    // Hacemos clic en la cruz del toast
    await user.click(screen.getByLabelText('Cerrar notificación'))

    // 3. ASSERT
    expect(
      screen.queryByText('Movimiento de ingreso (+) registrado con éxito.')
    ).not.toBeInTheDocument()
  })

  it('formatea correctamente fechas y talles en casos límite y atípicos', async () => {
    // 1. ARRANGE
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
            modelos_zapatos: null, // Prueba de fallback para modelo sin relaciones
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

    // 2. ACT
    render(<Movimientos />)

    // 3. ASSERT
    // Talle 'Unico' y fecha inválida se muestran como string tal cual
    expect(await screen.findByText('Talle Unico')).toBeInTheDocument()
    expect(screen.getByText('fecha-invalida')).toBeInTheDocument()
    expect(screen.getByText('Modelo #777')).toBeInTheDocument()

    // Talle nulo se formatea a '—'
    expect(screen.getByText('Talle —')).toBeInTheDocument()
    expect(screen.getByText('Modelo Fallback')).toBeInTheDocument()
  })

  it('gestiona la selección y limpieza de campos en la barra de búsqueda y en el modal', async () => {
    // 1. ARRANGE
    const user = userEvent.setup()
    setupApiMocks()
    render(<Movimientos />)
    await waitForMovimientosLoaded()

    // 2. ACT
    // En la barra superior: escribimos y borramos marca
    const inputMarca = screen.getByPlaceholderText('Ej: Nike, Puma...')
    await user.type(inputMarca, 'Texto Marca')
    await user.clear(inputMarca)

    // Escribimos y borramos categoría
    const inputCat = screen.getByPlaceholderText('Ej: Running, Casual...')
    await user.type(inputCat, 'Texto Categoria')
    await user.clear(inputCat)

    // Abrimos modal y probamos cambiar de marca/categoría limpiando el modelo
    await user.click(screen.getByRole('button', { name: /registrar movimiento/i }))
    const modal = screen.getByRole('heading', { name: /registrar movimiento/i }).closest('.fixed')

    const modalMarca = within(modal).getByPlaceholderText('Ej: Nike, Adidas...')
    await user.type(modalMarca, 'Marca Test')
    await user.clear(modalMarca)

    const modalCat = within(modal).getByPlaceholderText('Ej: Running, Casual...')
    await user.type(modalCat, 'Cat Test')
    await user.clear(modalCat)

    await user.click(within(modal).getByRole('button', { name: /cancelar/i }))

    // 3. ASSERT
    expect(inputMarca).toHaveValue('')
    expect(inputCat).toHaveValue('')
    expect(
      screen.queryByRole('heading', { name: /registrar movimiento/i })
    ).not.toBeInTheDocument()
  })

  it('muestra mensaje de error si falla una consulta de fetchMovimientos posterior', async () => {
    // 1. ARRANGE
    const user = userEvent.setup()
    setupApiMocks()
    render(<Movimientos />)
    await waitForMovimientosLoaded()

    // 2. ACT
    // Simulamos fallo en una búsqueda posterior
    api.get.mockRejectedValueOnce({
      response: { data: { message: 'Fallo al consultar movimientos' } },
    })

    await user.click(screen.getByRole('button', { name: /^Buscar$/i }))

    // 3. ASSERT
    expect(
      await screen.findByText('Fallo al consultar movimientos')
    ).toBeInTheDocument()
  })
})
