import { render, screen, within, waitFor, fireEvent } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import Stock from './Stock'
import api from '../api/axiosConfig'

/**
 * la tarea de esta página es:
 * Mostrar el inventario y stock de zapatos:
 * - Listar el inventario con ID de modelo, nombre, marca, talle y stock actual.
 * - Filtrar con embudo (marca/categoría -> modelo dependiente), talle y cantidad.
 * - Registrar nuevos talles (con stock inicial en 0) mediante modal validado.
 * - Eliminar físicamente registros de stock por error de tipeo (con modal de confirmación).
 * - Paginación unificada e indicador de total de registros.
 */

vi.mock('../api/axiosConfig')

describe('Página Stock', () => {
  // Configuración de helper:
  // Al montar la página de Stock, el componente realiza peticiones concurrentes
  // (/stock, /zapatos, /marcas y /categorias) para poblar las tablas y los selectores dependientes.
  // Centralizamos aca los datos de prueba y la función setupApiMocks para que cada test
  // cuente con un backend simulado coherente por defecto, permitiendo a la vez sobreescribir
  // cualquier respuesta en los casos de prueba específicos.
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
    { id_inventario: 1, id_modelo: 1, talle: 42, stock_actual: 5 },
    { id_inventario: 2, id_modelo: 1, talle: 40.5, stock_actual: 1 },
    { id_inventario: 3, id_modelo: 2, talle: 38, stock_actual: 0 },
    { id_inventario: 4, id_modelo: 2, talle: 39, stock_actual: 2 },
  ]

  const setupApiMocks = ({
    zapatos = mockZapatos,
    stock = mockStock,
    marcas = mockMarcas,
    categorias = mockCategorias,
    meta = { total: stock.length, lastPage: 1 },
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
      if (url.startsWith('/stock/modelo/')) {
        const parts = url.split('/')
        const modId = Number(parts[parts.length - 1])
        const filtered = stock.filter((s) => Number(s.id_modelo) === modId)
        return Promise.resolve({
          data: {
            data: filtered,
            meta: { total: filtered.length, lastPage: 1 },
          },
        })
      }
      if (url.includes('/stock')) {
        return Promise.resolve({
          data: {
            data: stock,
            meta: meta || { total: stock.length, lastPage: 1 },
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
    // 1. ARRANGE
    setupApiMocks()

    // 2. ACT
    render(<Stock />)

    // 3. ASSERT
    // Comprobamos el indicador de carga inicial
    expect(screen.getByText('Cargando inventario de stock...')).toBeInTheDocument()

    // Verificamos que se rendericen los modelos y marcas
    const airMaxRows = await screen.findAllByText('Air Max 90')
    expect(airMaxRows).toHaveLength(2)
    expect(screen.getAllByText('Superstar')).toHaveLength(2)
    expect(screen.getAllByText('Marca: Nike')).toHaveLength(2)
    expect(screen.getAllByText('Marca: Adidas')).toHaveLength(2)

    // Verificamos los talles formateados
    expect(screen.getByText('42')).toBeInTheDocument()
    expect(screen.getByText('40.5')).toBeInTheDocument()
    expect(screen.getByText('38')).toBeInTheDocument()
    expect(screen.getByText('39')).toBeInTheDocument()

    // Verificamos los badges de stock con sus niveles
    expect(screen.getByText('5 unidades')).toBeInTheDocument()
    expect(screen.getByText('1 unidad (Stock bajo)')).toBeInTheDocument()
    expect(screen.getByText('2 unidades (Stock bajo)')).toBeInTheDocument()
    expect(screen.getByText('0 unidades (Sin stock)')).toBeInTheDocument()

    // Indicador de total de registros
    expect(screen.getByText(/total:/i)).toHaveTextContent('Total: 4 registros')
  })

  it('muestra mensaje cuando no hay registros de stock', async () => {
    // 1. ARRANGE
    setupApiMocks({ stock: [], meta: { total: 0, lastPage: 1 } })

    // 2. ACT
    render(<Stock />)

    // 3. ASSERT
    expect(
      await screen.findByText('No se encontraron registros de stock')
    ).toBeInTheDocument()
    expect(
      screen.getByText('Probá ajustando los filtros de búsqueda por modelo, talle o cantidad.')
    ).toBeInTheDocument()
  })

  it('muestra mensaje de error y permite reintentar si la API falla en la carga inicial', async () => {
    // 1. ARRANGE
    api.get.mockRejectedValueOnce(new Error('Network error'))

    // 2. ACT
    render(<Stock />)

    // 3. ASSERT
    // Debe mostrarse el cartel de error con botón de reintento
    expect(
      await screen.findByText(
        'No se pudo conectar con el servidor para obtener los datos de stock.'
      )
    ).toBeInTheDocument()

    // Configuramos respuesta exitosa para el reintento
    setupApiMocks()
    await userEvent.setup().click(screen.getByRole('button', { name: /reintentar/i }))

    // Verifica que se cargan los datos correctamente
    expect(await waitForStockLoaded()).toBeInTheDocument()
  })

  it('aplica filtros por marca y categoría y desbloquea el selector de modelo dependiente', async () => {
    // 1. ARRANGE
    const user = userEvent.setup()
    setupApiMocks()
    render(<Stock />)
    await waitForStockLoaded()

    // 2. ACT
    // Al inicio el selector de modelo está deshabilitado
    const inputModelo = screen.getByPlaceholderText('Elegí primero una marca o categoría...')
    expect(inputModelo).toBeDisabled()

    // Seleccionamos la marca Nike
    const inputMarca = screen.getByPlaceholderText('Ej: Nike, Puma...')
    await user.click(inputMarca)
    const opcionNike = await screen.findByText('Nike')
    await user.click(opcionNike)

    // Ahora el selector de modelo debe estar habilitado
    expect(inputModelo).not.toBeDisabled()
    expect(inputModelo).toHaveAttribute('placeholder', 'Buscar modelo por nombre...')

    // Seleccionamos el modelo Air Max 90
    await user.click(inputModelo)
    const opcionModelo = await screen.findByText('Air Max 90 - Nike')
    await user.click(opcionModelo)

    // Presionamos Buscar
    await user.click(screen.getByRole('button', { name: /^Buscar$/i }))

    // 3. ASSERT
    // Se debe haber llamado al endpoint específico por modelo
    await waitFor(() => {
      expect(api.get).toHaveBeenCalledWith(
        '/stock/modelo/1',
        expect.objectContaining({ params: { page: 1, limit: 10 } })
      )
    })
  })

  it('gestiona los parámetros dinámicos de modelo cuando se ingresa texto libre en marca o categoría', async () => {
    // 1. ARRANGE
    const user = userEvent.setup()
    setupApiMocks()
    render(<Stock />)
    await waitForStockLoaded()

    // 2. ACT
    // Ingresamos texto libre en marca sin seleccionar una opción del desplegable
    const inputMarca = screen.getByPlaceholderText('Ej: Nike, Puma...')
    await user.type(inputMarca, 'Puma')

    // El selector de modelo se desbloquea porque el embudo tiene texto de marca
    const inputModelo = screen.getByPlaceholderText('Buscar modelo por nombre...')
    expect(inputModelo).not.toBeDisabled()

    // Ingresamos texto libre en categoría
    const inputCat = screen.getByPlaceholderText('Ej: Running, Casual...')
    await user.type(inputCat, 'Botines')

    // Borramos el texto de la marca para comprobar el desenganche
    await user.clear(inputMarca)
    expect(inputMarca).toHaveValue('')

    // Borramos el texto de la categoría
    await user.clear(inputCat)
    expect(inputCat).toHaveValue('')

    // 3. ASSERT
    // Al no tener marca ni categoría, el modelo vuelve a quedar bloqueado
    expect(
      screen.getByPlaceholderText('Elegí primero una marca o categoría...')
    ).toBeDisabled()
  })

  it('filtra en memoria por talle y por cantidad en stock', async () => {
    // 1. ARRANGE
    const user = userEvent.setup()
    setupApiMocks()
    render(<Stock />)
    await waitForStockLoaded()

    // 2. ACT
    // Filtramos por talle 40.5 y cantidad 1
    const inputTalle = screen.getByLabelText('Talle específico')
    const inputCantidad = screen.getByLabelText('Cantidad en stock')

    await user.type(inputTalle, '40.5')
    await user.type(inputCantidad, '1')
    await user.click(screen.getByRole('button', { name: /^Buscar$/i }))

    // 3. ASSERT
    // Solo debe verse el registro de talle 40.5
    expect(screen.getByText('40.5')).toBeInTheDocument()
    expect(screen.queryByText('42')).not.toBeInTheDocument()
    expect(screen.queryByText('38')).not.toBeInTheDocument()
  })

  it('filtra en memoria por marca sin modelo específico', async () => {
    // 1. ARRANGE
    const user = userEvent.setup()
    setupApiMocks()
    render(<Stock />)
    await waitForStockLoaded()

    // 2. ACT - Filtrar por marca Adidas (id 2)
    const inputMarca = screen.getByPlaceholderText('Ej: Nike, Puma...')
    await user.click(inputMarca)
    const opcionAdidas = await screen.findByText('Adidas')
    await user.click(opcionAdidas)

    await user.click(screen.getByRole('button', { name: /^Buscar$/i }))

    // 3. ASSERT
    // Solo deben verse los zapatos de Adidas (Superstar con talles 38 y 39)
    expect(screen.getByText('38')).toBeInTheDocument()
    expect(screen.getByText('39')).toBeInTheDocument()
    expect(screen.queryByText('42')).not.toBeInTheDocument()
    expect(screen.queryByText('40.5')).not.toBeInTheDocument()
  })

  it('filtra en memoria por categoría sin modelo específico', async () => {
    // 1. ARRANGE
    const user = userEvent.setup()
    setupApiMocks()
    render(<Stock />)
    await waitForStockLoaded()

    // 2. ACT - Filtrar por categoría Running (id 10)
    const inputCat = screen.getByPlaceholderText('Ej: Running, Casual...')
    await user.click(inputCat)
    const opcionRunning = await screen.findByText('Running')
    await user.click(opcionRunning)

    await user.click(screen.getByRole('button', { name: /^Buscar$/i }))

    // 3. ASSERT
    // Solo deben verse los zapatos de Running (Air Max 90 con talles 42 y 40.5)
    expect(screen.getByText('42')).toBeInTheDocument()
    expect(screen.getByText('40.5')).toBeInTheDocument()
    expect(screen.queryByText('38')).not.toBeInTheDocument()
  })

  it('permite restablecer todos los filtros con el botón Limpiar filtros', async () => {
    // 1. ARRANGE
    const user = userEvent.setup()
    setupApiMocks()
    render(<Stock />)
    await waitForStockLoaded()

    // 2. ACT
    // Escribimos valores en los inputs de talle y cantidad
    const inputTalle = screen.getByLabelText('Talle específico')
    const inputCantidad = screen.getByLabelText('Cantidad en stock')
    await user.type(inputTalle, '42')
    await user.type(inputCantidad, '5')

    // Presionamos Limpiar filtros
    await user.click(screen.getByRole('button', { name: /limpiar filtros/i }))

    // 3. ASSERT
    // Los campos deben quedar en blanco y volver a consultar la API general
    expect(inputTalle).toHaveValue(null)
    expect(inputCantidad).toHaveValue(null)
    expect(api.get).toHaveBeenCalledWith(
      '/stock',
      expect.objectContaining({ params: { page: 1, limit: 10 } })
    )
  })

  it('permite navegar de página y cambiar el límite de registros por página', async () => {
    // 1. ARRANGE
    const user = userEvent.setup()
    setupApiMocks({
      meta: { total: 25, lastPage: 3 },
    })
    render(<Stock />)
    await waitForStockLoaded()

    // 2. ACT & ASSERT
    // Navegamos a la página 2
    const botonSiguiente = screen.getByRole('button', { name: /siguiente/i })
    await user.click(botonSiguiente)
    expect(api.get).toHaveBeenCalledWith(
      '/stock',
      expect.objectContaining({ params: { page: 2, limit: 10 } })
    )

    // Cambiamos el límite de registros por página a 20
    const selectLimit = screen.getByDisplayValue('10')
    await user.selectOptions(selectLimit, '20')
    expect(api.get).toHaveBeenCalledWith(
      '/stock',
      expect.objectContaining({ params: { page: 1, limit: 20 } })
    )
  })

  it('permite registrar un nuevo talle exitosamente desde el modal', async () => {
    // 1. ARRANGE
    const user = userEvent.setup()
    setupApiMocks()
    api.post.mockResolvedValueOnce({
      data: { id_inventario: 99, id_modelo: 1, talle: 43, stock_actual: 0 },
    })

    render(<Stock />)
    await waitForStockLoaded()

    // 2. ACT
    // Abrimos el modal de registrar talle
    await user.click(screen.getByRole('button', { name: /registrar talle/i }))
    expect(screen.getByRole('heading', { name: /registrar talle/i })).toBeInTheDocument()

    // En el modal, seleccionamos Marca Nike
    const modalMarca = screen.getByPlaceholderText('Ej: Nike, Adidas...')
    await user.click(modalMarca)
    const opcionNike = await screen.findByText('Nike')
    await user.click(opcionNike)

    // Seleccionamos Modelo Air Max 90
    const modalModelo = screen.getByPlaceholderText('Buscar modelo por nombre...')
    await user.click(modalModelo)
    const opcionModelo = await screen.findByText('Air Max 90 - Nike')
    await user.click(opcionModelo)

    // Ingresamos el talle 43 en el input del modal
    const inputTalle = document.getElementById('modal_talle')
    await user.type(inputTalle, '43')

    // Enviamos el formulario
    await user.click(screen.getByRole('button', { name: /guardar talle/i }))

    // 3. ASSERT
    // Verifica llamada POST con los datos numéricos correctos
    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith('/stock', {
        id_modelo: 1,
        talle: 43,
      })
    })

    // Muestra el toast de confirmación y el modal se cierra
    expect(
      await screen.findByText(
        'Talle 43 registrado exitosamente con stock inicial de 0.'
      )
    ).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: /registrar talle/i })).not.toBeInTheDocument()
  })

  it('muestra error de validación en el modal si faltan campos o el talle es inválido', async () => {
    // 1. ARRANGE
    const user = userEvent.setup()
    setupApiMocks()
    render(<Stock />)
    await waitForStockLoaded()

    // 2. ACT & ASSERT
    await user.click(screen.getByRole('button', { name: /registrar talle/i }))

    // Intento 1: Enviar formulario vacío
    await user.click(screen.getByRole('button', { name: /guardar talle/i }))
    expect(
      await screen.findByText('Faltan completar campos obligatorios')
    ).toBeInTheDocument()

    // Intento 2: Seleccionar marca pero escribir modelo manual sin seleccionar ID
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

    // Intento 3: Seleccionar modelo válido pero ingresar talle 0
    await user.clear(modalModelo)
    await user.click(modalModelo)
    await user.click(await screen.findByText('Air Max 90 - Nike'))

    await user.clear(inputTalle)
    await user.type(inputTalle, '0')
    await user.click(screen.getByRole('button', { name: /guardar talle/i }))

    expect(await screen.findByText('El talle debe ser mayor a 0.')).toBeInTheDocument()

    // Intento 4: Ingresar talle negativo (-2)
    await user.clear(inputTalle)
    await user.type(inputTalle, '-2')
    await user.click(screen.getByRole('button', { name: /guardar talle/i }))

    expect(
      await screen.findByText('No se permiten números negativos.')
    ).toBeInTheDocument()
  })

  it('muestra error específico si el servidor indica que el talle ya existe o modelo inactivo', async () => {
    // 1. ARRANGE
    const user = userEvent.setup()
    setupApiMocks()
    render(<Stock />)
    await waitForStockLoaded()

    await user.click(screen.getByRole('button', { name: /registrar talle/i }))

    // Seleccionamos Marca y Modelo
    const modalMarca = screen.getByPlaceholderText('Ej: Nike, Adidas...')
    await user.click(modalMarca)
    await user.click(await screen.findByText('Nike'))

    const modalModelo = screen.getByPlaceholderText('Buscar modelo por nombre...')
    await user.click(modalModelo)
    await user.click(await screen.findByText('Air Max 90 - Nike'))

    const inputTalle = document.getElementById('modal_talle')
    await user.type(inputTalle, '42')

    // 2. ACT - Caso 1: Error 409 duplicado
    api.post.mockRejectedValueOnce({
      response: {
        status: 409,
        data: { message: 'Este zapato ya tiene este talle registrado' },
      },
    })
    await user.click(screen.getByRole('button', { name: /guardar talle/i }))

    // 3. ASSERT
    expect(
      await screen.findByText(
        'Este talle ya existe en el inventario para este modelo.'
      )
    ).toBeInTheDocument()

    // 2. ACT - Caso 2: Error 400 modelo inactivo
    api.post.mockRejectedValueOnce({
      response: {
        status: 400,
        data: { message: 'El modelo se encuentra inactivo' },
      },
    })
    await user.click(screen.getByRole('button', { name: /guardar talle/i }))

    // 3. ASSERT
    expect(
      await screen.findByText(
        'No se pueden registrar nuevos talles en un modelo inactivo.'
      )
    ).toBeInTheDocument()

    // 2. ACT - Caso 3: Error genérico del servidor con array de mensajes
    api.post.mockRejectedValueOnce({
      response: {
        status: 500,
        data: { message: ['Fallo en base de datos', 'Intente más tarde'] },
      },
    })
    await user.click(screen.getByRole('button', { name: /guardar talle/i }))

    // 3. ASSERT
    expect(
      await screen.findByText('Fallo en base de datos, Intente más tarde')
    ).toBeInTheDocument()
  })

  it('permite cerrar el modal de registrar talle sin guardar (Cancelar, cruz y backdrop)', async () => {
    // 1. ARRANGE
    const user = userEvent.setup()
    setupApiMocks()
    render(<Stock />)
    await waitForStockLoaded()

    // 2. ACT - Cierre por botón Cancelar
    await user.click(screen.getByRole('button', { name: /registrar talle/i }))
    expect(screen.getByRole('heading', { name: /registrar talle/i })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /cancelar/i }))
    expect(screen.queryByRole('heading', { name: /registrar talle/i })).not.toBeInTheDocument()

    // ACT - Cierre por cruz del header (aria-label="Cerrar modal")
    await user.click(screen.getByRole('button', { name: /registrar talle/i }))
    await user.click(screen.getByLabelText('Cerrar modal'))
    expect(screen.queryByRole('heading', { name: /registrar talle/i })).not.toBeInTheDocument()

    // ACT - Cierre por clic en backdrop (fondo oscuro exterior)
    await user.click(screen.getByRole('button', { name: /registrar talle/i }))
    const backdrop = screen.getByRole('heading', { name: /registrar talle/i }).closest('.fixed')
    fireEvent.click(backdrop)
    expect(screen.queryByRole('heading', { name: /registrar talle/i })).not.toBeInTheDocument()
  })

  it('permite eliminar un registro de stock tras confirmación en el modal', async () => {
    // 1. ARRANGE
    const user = userEvent.setup()
    setupApiMocks()
    api.delete.mockResolvedValueOnce({})

    render(<Stock />)
    await waitForStockLoaded()

    // 2. ACT
    // Presionamos el botón de eliminar del primer registro (talle 42)
    const botonesEliminar = screen.getAllByRole('button', {
      name: /eliminar \(error de tipeo\)/i,
    })
    await user.click(botonesEliminar[0])

    // Verifica que se abra el modal de confirmación
    expect(
      await screen.findByText('¿Eliminar talle 42 del modelo "Air Max 90"?')
    ).toBeInTheDocument()

    // Confirmamos la eliminación
    await user.click(screen.getByRole('button', { name: /sí, eliminar fila/i }))

    // 3. ASSERT
    // Verifica llamada a DELETE /stock/1
    await waitFor(() => {
      expect(api.delete).toHaveBeenCalledWith('/stock/1')
    })

    // Muestra toast de éxito
    expect(
      await screen.findByText('Registro de stock eliminado exitosamente.')
    ).toBeInTheDocument()
  })

  it('retrocede automáticamente de página si se elimina el único elemento de una página mayor a 1', async () => {
    // 1. ARRANGE
    const user = userEvent.setup()
    // Configuramos página 2 con 1 solo item
    setupApiMocks({
      stock: [{ id_inventario: 50, id_modelo: 1, talle: 44, stock_actual: 3 }],
      meta: { total: 11, lastPage: 2 },
    })
    api.delete.mockResolvedValueOnce({})

    render(<Stock />)
    expect(await screen.findByText('44')).toBeInTheDocument()

    // 2. ACT
    // Navegamos a la página 2 con el botón Siguiente
    const botonSiguiente = screen.getByRole('button', { name: /siguiente/i })
    await user.click(botonSiguiente)

    // Eliminamos el único elemento
    const botonEliminar = screen.getByRole('button', {
      name: /eliminar \(error de tipeo\)/i,
    })
    await user.click(botonEliminar)

    await user.click(screen.getByRole('button', { name: /sí, eliminar fila/i }))

    // 3. ASSERT
    // Al eliminarse el único elemento en página 2, debe solicitar automáticamente la página 1
    await waitFor(() => {
      expect(api.get).toHaveBeenCalledWith(
        '/stock',
        expect.objectContaining({ params: { page: 1, limit: 10 } })
      )
    })
  })

  it('muestra toast de error si el servidor rechaza la eliminación de un registro de stock', async () => {
    // 1. ARRANGE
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

    // 2. ACT
    const botonesEliminar = screen.getAllByRole('button', {
      name: /eliminar \(error de tipeo\)/i,
    })
    await user.click(botonesEliminar[0])

    await user.click(screen.getByRole('button', { name: /sí, eliminar fila/i }))

    // 3. ASSERT
    expect(
      await screen.findByText(
        'No se puede eliminar el registro de inventario porque tiene movimientos asociados.'
      )
    ).toBeInTheDocument()
  })

  it('permite cerrar el modal de confirmación sin ejecutar la eliminación (Cancelar y backdrop)', async () => {
    // 1. ARRANGE
    const user = userEvent.setup()
    setupApiMocks()

    render(<Stock />)
    await waitForStockLoaded()

    // 2. ACT - Cierre por botón Cancelar
    const botonesEliminar = screen.getAllByRole('button', {
      name: /eliminar \(error de tipeo\)/i,
    })
    await user.click(botonesEliminar[0])

    const modalTitle = await screen.findByText('¿Eliminar talle 42 del modelo "Air Max 90"?')
    expect(modalTitle).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /cancelar/i }))

    // 3. ASSERT
    expect(
      screen.queryByText('¿Eliminar talle 42 del modelo "Air Max 90"?')
    ).not.toBeInTheDocument()

    // ACT - Cierre por clic en backdrop
    await user.click(botonesEliminar[0])
    const backdrop = (await screen.findByText('¿Eliminar talle 42 del modelo "Air Max 90"?')).closest('.fixed')
    fireEvent.click(backdrop)
    expect(
      screen.queryByText('¿Eliminar talle 42 del modelo "Air Max 90"?')
    ).not.toBeInTheDocument()
  })

  it('permite cerrar el toast de notificación haciendo clic en la cruz', async () => {
    // 1. ARRANGE
    const user = userEvent.setup()
    setupApiMocks()
    api.delete.mockResolvedValueOnce({})

    render(<Stock />)
    await waitForStockLoaded()

    // 2. ACT
    const botonesEliminar = screen.getAllByRole('button', {
      name: /eliminar \(error de tipeo\)/i,
    })
    await user.click(botonesEliminar[0])
    await user.click(screen.getByRole('button', { name: /sí, eliminar fila/i }))

    expect(
      await screen.findByText('Registro de stock eliminado exitosamente.')
    ).toBeInTheDocument()

    // Hacemos clic en la cruz del toast
    await user.click(screen.getByLabelText('Cerrar notificación'))

    // 3. ASSERT
    expect(
      screen.queryByText('Registro de stock eliminado exitosamente.')
    ).not.toBeInTheDocument()
  })

  it('formatea correctamente los números de talle enteros, decimales y no numéricos', async () => {
    // 1. ARRANGE
    setupApiMocks({
      stock: [
        { id_inventario: 1, id_modelo: 1, talle: '41.0', stock_actual: 4 },
        { id_inventario: 2, id_modelo: 1, talle: '42.5', stock_actual: 4 },
        { id_inventario: 3, id_modelo: 1, talle: 'Unico', stock_actual: 4 },
      ],
    })

    // 2. ACT
    render(<Stock />)

    // 3. ASSERT
    // 41.0 debe formatearse a '41'
    expect(await screen.findByText('41')).toBeInTheDocument()
    // 42.5 debe mantenerse con decimal '42.5'
    expect(screen.getByText('42.5')).toBeInTheDocument()
    // 'Unico' no es número, debe mostrarse tal cual
    expect(screen.getByText('Unico')).toBeInTheDocument()
  })

  it('ejecuta los manejadores de validación HTML personalizada en los inputs de talle y cantidad', async () => {
    // 1. ARRANGE
    const user = userEvent.setup()
    setupApiMocks()
    render(<Stock />)
    await waitForStockLoaded()

    const triggerInvalid = (el, validity) => {
      Object.defineProperty(el, 'validity', { value: validity, configurable: true })
      fireEvent.invalid(el)
    }

    // 2. ACT & ASSERT
    // Inputs del buscador
    const inputTalle = screen.getByLabelText('Talle específico')
    triggerInvalid(inputTalle, { rangeUnderflow: true })
    triggerInvalid(inputTalle, { badInput: true })
    triggerInvalid(inputTalle, {})
    fireEvent.input(inputTalle)

    const inputCantidad = screen.getByLabelText('Cantidad en stock')
    triggerInvalid(inputCantidad, { rangeUnderflow: true })
    triggerInvalid(inputCantidad, { badInput: true })
    triggerInvalid(inputCantidad, {})
    fireEvent.input(inputCantidad)

    // Inputs con valor negativo directo en handleInputChange
    fireEvent.change(inputTalle, { target: { name: 'talle', value: '-1' } })
    fireEvent.change(inputCantidad, { target: { name: 'cantidad', value: '-2' } })

    // Intentar consultar con valores negativos debe cancelarse
    await user.click(screen.getByRole('button', { name: /^Buscar$/i }))

    // Modal de registrar talle
    await user.click(screen.getByRole('button', { name: /registrar talle/i }))
    const modalTalle = document.getElementById('modal_talle')
    triggerInvalid(modalTalle, { rangeUnderflow: true })
    triggerInvalid(modalTalle, { badInput: true })
    triggerInvalid(modalTalle, {})
    fireEvent.input(modalTalle)
    await user.click(screen.getByRole('button', { name: /cancelar/i }))
  })

  it('muestra mensaje de error si falla una consulta posterior en fetchStock', async () => {
    // 1. ARRANGE
    const user = userEvent.setup()
    setupApiMocks()
    render(<Stock />)
    await waitForStockLoaded()

    // 2. ACT
    // Simulamos fallo en la siguiente consulta de stock
    api.get.mockImplementation((url) => {
      if (url.includes('/stock')) {
        return Promise.reject({
          response: { data: { message: 'Fallo al consultar stock actualizado' } },
        })
      }
      return Promise.resolve({ data: [] })
    })

    await user.click(screen.getByRole('button', { name: /^Buscar$/i }))

    // 3. ASSERT
    expect(
      await screen.findByText('Fallo al consultar stock actualizado')
    ).toBeInTheDocument()
  })

  it('gestiona items con propiedades anidadas alternativas o sin datos de zapato', async () => {
    // 1. ARRANGE
    setupApiMocks({
      stock: [
        {
          id_inventario: 80,
          id_modelo: 999, // ID que no está en el catálogo inicial
          modelos_zapatos: {
            nombre_modelo: 'Zapato Especial Anidado',
            marcas: { nombre_marca: 'Especial' },
          },
          talle: 41,
          stock_actual: 10,
        },
        {
          id_inventario: 81,
          id_modelo: 888, // Sin modelos_zapatos ni en el mapa
          nombre_modelo: 'Zapato Fallback',
          talle: 40,
          stock_actual: 0,
        },
        {
          id_inventario: 82,
          id_modelo: 777, // Sin nombre de ningún tipo
          talle: 42,
          stock_actual: 3,
        },
      ],
    })

    // 2. ACT
    render(<Stock />)

    // 3. ASSERT
    expect(await screen.findByText('Zapato Especial Anidado')).toBeInTheDocument()
    expect(screen.getByText('Marca: Especial')).toBeInTheDocument()
    expect(screen.getByText('Zapato Fallback')).toBeInTheDocument()
    expect(screen.getByText('Modelo #777')).toBeInTheDocument()
  })

  it('gestiona la selección y limpieza de categoría y marca en el modal de registrar talle', async () => {
    // 1. ARRANGE
    const user = userEvent.setup()
    setupApiMocks()
    render(<Stock />)
    await waitForStockLoaded()

    // 2. ACT & ASSERT
    await user.click(screen.getByRole('button', { name: /registrar talle/i }))
    const modal = screen.getByRole('heading', { name: /registrar talle/i }).closest('.fixed')

    // Seleccionamos categoría Running en el modal
    const modalCat = within(modal).getByPlaceholderText('Ej: Running, Casual...')
    await user.click(modalCat)
    const opcionRunning = await screen.findByText('Running')
    await user.click(opcionRunning)

    // El selector de modelo del modal se habilita
    const modalModelo = within(modal).getByPlaceholderText('Buscar modelo por nombre...')
    expect(modalModelo).not.toBeDisabled()

    // Escribimos texto libre en modelo y lo borramos mientras el embudo sigue desbloqueado
    await user.type(modalModelo, 'Modelo Test')
    await user.clear(modalModelo)
    expect(modalModelo).toHaveValue('')

    // Escribimos texto libre en marca del modal y luego lo borramos
    const modalMarca = within(modal).getByPlaceholderText('Ej: Nike, Adidas...')
    await user.type(modalMarca, 'Marca Test')
    await user.clear(modalMarca)
    expect(modalMarca).toHaveValue('')

    // Ahora sí borramos el texto de la categoría para comprobar la limpieza del embudo
    await user.clear(modalCat)
    expect(modalCat).toHaveValue('')

    await user.click(within(modal).getByRole('button', { name: /cancelar/i }))
  })

  it('limpia filtros y dependencias en la barra de búsqueda al borrar texto de categoría y marca', async () => {
    // 1. ARRANGE
    const user = userEvent.setup()
    setupApiMocks()
    render(<Stock />)
    await waitForStockLoaded()

    // 2. ACT & ASSERT
    // Seleccionamos categoría en la barra superior
    const inputCat = screen.getByPlaceholderText('Ej: Running, Casual...')
    await user.click(inputCat)
    await user.click(await screen.findByText('Running'))

    // Seleccionamos modelo dependiente
    const inputModelo = screen.getByPlaceholderText('Buscar modelo por nombre...')
    await user.click(inputModelo)
    await user.click(await screen.findByText('Air Max 90 - Nike'))

    // Borramos el modelo escribiendo y limpiando
    await user.clear(inputModelo)
    expect(inputModelo).toHaveValue('')

    // Borramos el texto de la categoría
    await user.clear(inputCat)
    expect(inputCat).toHaveValue('')

    // Borramos el texto de la marca
    const inputMarca = screen.getByPlaceholderText('Ej: Nike, Puma...')
    await user.type(inputMarca, 'Nike')
    await user.clear(inputMarca)
    expect(inputMarca).toHaveValue('')
  })

  it('comprueba validaciones HTML5 nativas en el submit del buscador', async () => {
    // 1. ARRANGE
    setupApiMocks()
    render(<Stock />)
    await waitForStockLoaded()

    // 2. ACT
    // Simulamos un evento submit con checkValidity falso para reportar validez nativa
    const form = screen.getByPlaceholderText('Ej: Nike, Puma...').closest('form')
    const mockReportValidity = vi.fn()
    form.checkValidity = () => false
    form.reportValidity = mockReportValidity

    fireEvent.submit(form)

    // 3. ASSERT
    expect(mockReportValidity).toHaveBeenCalled()
  })
})
