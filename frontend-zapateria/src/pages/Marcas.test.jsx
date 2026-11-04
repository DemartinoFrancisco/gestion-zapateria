import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import Marcas from './Marcas'
import api from '../api/axiosConfig'

/**
 * la tarea de esta página es:
 * Administrar el catálogo de marcas del sistema:
 * - Listar las marcas con paginación y buscador en tiempo real.
 * - Crear nuevas marcas mediante un modal con validaciones.
 * - Editar marcas existentes.
 * - Eliminar marcas (con modal de confirmación de impacto).
 * - Inactivar o reactivar masivamente los modelos de zapatos de una marca.
 */

// Mockeamos la API para simular las respuestas del backend
vi.mock('../api/axiosConfig', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  },
}))

describe('Página Marcas', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('muestra el estado de carga y luego lista las marcas devueltas por la API', async () => {
    // 1. ARRANGE
    // Preparamos dos marcas de ejemplo
    api.get.mockResolvedValueOnce({
      data: {
        data: [
          { id_marca: 1, nombre_marca: 'Nike' },
          { id_marca: 2, nombre_marca: 'Adidas' },
        ],
        meta: { total: 2, lastPage: 1 },
      },
    })

    // 2. ACT
    // Renderizamos la página
    render(<Marcas />)

    // 3. ASSERT
    // Al principio debe verse el spinner de carga
    expect(screen.getByText(/Cargando marcas desde la base de datos.../i)).toBeInTheDocument()

    // Luego de completarse la petición, se deben mostrar las marcas en la tabla
    expect(await screen.findByText('Nike')).toBeInTheDocument()
    expect(screen.getByText('Adidas')).toBeInTheDocument()
    expect(screen.getByText('#1')).toBeInTheDocument()
    expect(screen.getByText('#2')).toBeInTheDocument()
  })

  it('muestra mensaje cuando no hay marcas registradas', async () => {
    // 1. ARRANGE
    // La API responde lista vacía
    api.get.mockResolvedValueOnce({
      data: {
        data: [],
        meta: { total: 0, lastPage: 1 },
      },
    })

    // 2. ACT
    render(<Marcas />)

    // 3. ASSERT
    // Comprobamos el mensaje de lista vacía en el DOM
    expect(await screen.findByText('No hay marcas registradas.')).toBeInTheDocument()
    expect(screen.getByText(/Hacé clic en "\+ Nueva Marca"/i)).toBeInTheDocument()
  })

  it('muestra mensaje de error y permite reintentar si la API falla', async () => {
    // 1. ARRANGE
    // Primera llamada falla, segunda llamada (reintento) responde con éxito
    const user = userEvent.setup()
    api.get
      .mockRejectedValueOnce(new Error('Network error'))
      .mockResolvedValueOnce({
        data: {
          data: [{ id_marca: 1, nombre_marca: 'Puma' }],
          meta: { total: 1, lastPage: 1 },
        },
      })

    render(<Marcas />)

    // 3. ASSERT inicial
    // Comprobamos que muestre el cartel rojo de error de conexión
    expect(
      await screen.findByText('No se pudo conectar con el servidor para obtener las marcas.')
    ).toBeInTheDocument()

    // 2. ACT
    // El usuario presiona el botón "Reintentar"
    await user.click(screen.getByRole('button', { name: /reintentar/i }))

    // 3. ASSERT final
    // Ahora sí debe cargar y mostrar la marca
    expect(await screen.findByText('Puma')).toBeInTheDocument()
  })

  it('filtra las marcas en el servidor por nombre o ID y permite limpiar el buscador', async () => {
    const user = userEvent.setup()
    api.get
      .mockResolvedValueOnce({
        data: {
          data: [
            { id_marca: 10, nombre_marca: 'Nike', activa: true },
            { id_marca: 20, nombre_marca: 'Adidas', activa: true },
          ],
          meta: { total: 2, lastPage: 1 },
        },
      })
      .mockResolvedValueOnce({
        data: {
          data: [{ id_marca: 10, nombre_marca: 'Nike', activa: true }],
          meta: { total: 1, lastPage: 1 },
        },
      })
      .mockResolvedValueOnce({
        data: {
          data: [
            { id_marca: 10, nombre_marca: 'Nike', activa: true },
            { id_marca: 20, nombre_marca: 'Adidas', activa: true },
          ],
          meta: { total: 2, lastPage: 1 },
        },
      })

    render(<Marcas />)
    expect(await screen.findByText('Nike')).toBeInTheDocument()
    expect(screen.getByText('Adidas')).toBeInTheDocument()

    // Escribimos "Nike" en el buscador -> dispara búsqueda server-side tras el debounce
    const searchInput = screen.getByPlaceholderText(/Buscar marca por nombre o por ID.../i)
    await user.type(searchInput, 'Nike')

    await waitFor(() => {
      expect(api.get).toHaveBeenCalledWith(
        '/marcas?page=1&limit=10&search=Nike',
        expect.any(Object),
      )
    })
    expect(screen.getByText('Nike')).toBeInTheDocument()
    expect(screen.queryByText('Adidas')).not.toBeInTheDocument()

    // Limpiamos la búsqueda presionando el botón (X)
    const clearButton = screen.getByTitle('Limpiar búsqueda')
    await user.click(clearButton)

    expect(await screen.findByText('Adidas')).toBeInTheDocument()
    expect(screen.getByText('Nike')).toBeInTheDocument()
  })

  it('muestra mensaje informativo cuando el filtro de búsqueda no encuentra coincidencias', async () => {
    const user = userEvent.setup()
    api.get
      .mockResolvedValueOnce({
        data: {
          data: [{ id_marca: 1, nombre_marca: 'Nike', activa: true }],
          meta: { total: 1, lastPage: 1 },
        },
      })
      .mockResolvedValueOnce({
        data: {
          data: [],
          meta: { total: 0, lastPage: 1 },
        },
      })

    render(<Marcas />)
    expect(await screen.findByText('Nike')).toBeInTheDocument()

    const searchInput = screen.getByPlaceholderText(/Buscar marca por nombre o por ID.../i)
    await user.type(searchInput, 'Inexistente')

    expect(
      await screen.findByText('No se encontraron marcas para "Inexistente".')
    ).toBeInTheDocument()
  })

  it('permite crear una marca exitosamente mediante el modal', async () => {
    // 1. ARRANGE
    const user = userEvent.setup()
    api.get.mockResolvedValueOnce({
      data: {
        data: [],
        meta: { total: 0, lastPage: 1 },
      },
    })
    api.post.mockResolvedValueOnce({
      data: { id_marca: 3, nombre_marca: 'Topper' },
    })
    // Mock para el refresco de tabla posterior a la creación
    api.get.mockResolvedValueOnce({
      data: {
        data: [{ id_marca: 3, nombre_marca: 'Topper' }],
        meta: { total: 1, lastPage: 1 },
      },
    })

    render(<Marcas />)
    await screen.findByText('No hay marcas registradas.')

    // 2. ACT
    // Abrimos el modal de creación
    await user.click(screen.getByRole('button', { name: /nueva marca/i }))

    // Comprobamos que el modal abrió
    expect(screen.getByRole('heading', { name: /nueva marca/i })).toBeInTheDocument()

    // Escribimos el nombre y enviamos el formulario
    const inputNombre = screen.getByPlaceholderText(/Ej: Puma, Reebok, Nike.../i)
    await user.type(inputNombre, 'Topper')
    await user.click(screen.getByRole('button', { name: /guardar marca/i }))

    // 3. ASSERT
    // Verificamos que se llamó a la API con los datos correctos
    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith('/marcas', { nombre_marca: 'Topper' })
    })

    // Se debe mostrar el toast flotante de éxito
    expect(await screen.findByText(/Marca "Topper" creada exitosamente./i)).toBeInTheDocument()
  })

  it('muestra error de validación si se intenta guardar una marca con el campo vacío', async () => {
    // 1. ARRANGE
    const user = userEvent.setup()
    api.get.mockResolvedValueOnce({
      data: { data: [], meta: { total: 0, lastPage: 1 } },
    })

    render(<Marcas />)
    await screen.findByText('No hay marcas registradas.')

    // 2. ACT
    // Abrimos modal y presionamos Guardar sin escribir nada
    await user.click(screen.getByRole('button', { name: /nueva marca/i }))
    await user.click(screen.getByRole('button', { name: /guardar marca/i }))

    // 3. ASSERT
    // No debe llamar a api.post y debe mostrar el mensaje de validación
    expect(api.post).not.toHaveBeenCalled()
    expect(screen.getByText('Faltan completar campos obligatorios')).toBeInTheDocument()
  })

  it('permite editar una marca existente y actualiza la fila', async () => {
    // 1. ARRANGE
    const user = userEvent.setup()
    api.get.mockResolvedValueOnce({
      data: {
        data: [{ id_marca: 1, nombre_marca: 'Nike' }],
        meta: { total: 1, lastPage: 1 },
      },
    })
    api.patch.mockResolvedValueOnce({
      data: { id_marca: 1, nombre_marca: 'Nike Sportswear' },
    })

    render(<Marcas />)
    expect(await screen.findByText('Nike')).toBeInTheDocument()

    // 2. ACT
    // Click en Editar de la fila
    await user.click(screen.getByRole('button', { name: /editar/i }))

    // El modal abre con el nombre previo
    expect(screen.getByRole('heading', { name: /editar marca/i })).toBeInTheDocument()
    const inputNombre = screen.getByPlaceholderText(/Ej: Puma, Reebok, Nike.../i)
    expect(inputNombre).toHaveValue('Nike')

    // Modificamos el texto y guardamos
    await user.clear(inputNombre)
    await user.type(inputNombre, 'Nike Sportswear')
    await user.click(screen.getByRole('button', { name: /actualizar/i }))

    // 3. ASSERT
    // Comprobamos la llamada PATCH y que la tabla refleje el nuevo nombre
    await waitFor(() => {
      expect(api.patch).toHaveBeenCalledWith('/marcas/1', { nombre_marca: 'Nike Sportswear' })
    })

    expect(await screen.findByText('Nike Sportswear')).toBeInTheDocument()
    expect(screen.getByText(/Marca actualizada a "Nike Sportswear"./i)).toBeInTheDocument()
  })

  it('permite eliminar una marca tras confirmar en el modal', async () => {
    // 1. ARRANGE
    const user = userEvent.setup()
    api.get.mockResolvedValueOnce({
      data: {
        data: [{ id_marca: 1, nombre_marca: 'MarcaParaBorrar' }],
        meta: { total: 1, lastPage: 1 },
      },
    })
    api.delete.mockResolvedValueOnce({ data: { message: 'Eliminada' } })
    // Mock para refrescar la lista tras borrar
    api.get.mockResolvedValueOnce({
      data: { data: [], meta: { total: 0, lastPage: 1 } },
    })

    render(<Marcas />)
    expect(await screen.findByText('MarcaParaBorrar')).toBeInTheDocument()

    // 2. ACT
    // Presionamos Borrar en la fila
    await user.click(screen.getByRole('button', { name: /borrar/i }))

    // Debe abrir el modal de confirmación
    expect(screen.getByText('¿Eliminar la marca "MarcaParaBorrar"?')).toBeInTheDocument()

    // Confirmamos la eliminación
    await user.click(screen.getByRole('button', { name: /sí, eliminar marca/i }))

    // 3. ASSERT
    // Comprobamos la llamada DELETE y el toast de éxito
    await waitFor(() => {
      expect(api.delete).toHaveBeenCalledWith('/marcas/1')
    })

    expect(await screen.findByText(/Marca "MarcaParaBorrar" eliminada exitosamente./i)).toBeInTheDocument()
  })

  it('permite inactivar y reactivar masivamente los zapatos de una marca', async () => {
    // 1. ARRANGE
    const user = userEvent.setup()
    api.get.mockResolvedValueOnce({
      data: {
        data: [{ id_marca: 5, nombre_marca: 'Vans' }],
        meta: { total: 1, lastPage: 1 },
      },
    })
    api.patch.mockResolvedValueOnce({
      data: { zapatosInactivados: 4 },
    })
    api.patch.mockResolvedValueOnce({
      data: { zapatosReactivados: 4 },
    })

    render(<Marcas />)
    expect(await screen.findByText('Vans')).toBeInTheDocument()

    // 2. ACT (Inactivar)
    await user.click(screen.getByRole('button', { name: /^inactivar$/i }))
    expect(screen.getByText('¿Inactivar zapatos de "Vans"?')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /sí, inactivar zapatos/i }))

    // 3. ASSERT (Inactivar)
    await waitFor(() => {
      expect(api.patch).toHaveBeenCalledWith('/marcas/5/inactivar-zapatos')
    })
    expect(
      await screen.findByText(/Zapatos de "Vans" inactivados. Modelos ocultados del catálogo: 4./i)
    ).toBeInTheDocument()

    // 2. ACT 2 (Reactivar)
    await user.click(screen.getByRole('button', { name: /^activar$/i }))
    expect(screen.getByText('¿Reactivar zapatos de "Vans"?')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /sí, reactivar zapatos/i }))

    // 3. ASSERT (Reactivar)
    await waitFor(() => {
      expect(api.patch).toHaveBeenCalledWith('/marcas/5/activar-zapatos')
    })
    expect(
      await screen.findByText(/Zapatos de "Vans" reactivados. Modelos restaurados en catálogo: 4./i)
    ).toBeInTheDocument()
  })

  it('permite cambiar de página navegando con el componente de paginación', async () => {
    // 1. ARRANGE
    const user = userEvent.setup()
    // Página 1 inicial
    api.get.mockResolvedValueOnce({
      data: {
        data: [{ id_marca: 1, nombre_marca: 'Marca Pagina 1' }],
        meta: { total: 20, lastPage: 2 },
      },
    })
    // Página 2 solicitada
    api.get.mockResolvedValueOnce({
      data: {
        data: [{ id_marca: 2, nombre_marca: 'Marca Pagina 2' }],
        meta: { total: 20, lastPage: 2 },
      },
    })

    render(<Marcas />)
    expect(await screen.findByText('Marca Pagina 1')).toBeInTheDocument()

    // 2. ACT
    // Presionamos el botón Siguiente de la paginación
    const nextButton = screen.getByRole('button', { name: /siguiente/i })
    await user.click(nextButton)

    // 3. ASSERT
    // Comprobamos que pidió la página 2 a la API
    await waitFor(() => {
      expect(api.get).toHaveBeenCalledWith('/marcas?page=2&limit=10', expect.any(Object))
    })
    expect(await screen.findByText('Marca Pagina 2')).toBeInTheDocument()
  })

  it('permite cerrar el modal de creación sin guardar al presionar Cancelar', async () => {
    // 1. ARRANGE
    const user = userEvent.setup()
    api.get.mockResolvedValueOnce({
      data: { data: [], meta: { total: 0, lastPage: 1 } },
    })

    render(<Marcas />)
    await screen.findByText('No hay marcas registradas.')

    // 2. ACT
    // Abrimos el modal y presionamos Cancelar
    await user.click(screen.getByRole('button', { name: /nueva marca/i }))
    expect(screen.getByRole('heading', { name: /nueva marca/i })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /cancelar/i }))

    // 3. ASSERT
    // El modal desaparece y no se envía nada a la API
    expect(screen.queryByRole('heading', { name: /nueva marca/i })).not.toBeInTheDocument()
    expect(api.post).not.toHaveBeenCalled()
  })

  it('permite cerrar el modal de confirmación sin ejecutar la acción', async () => {
    // 1. ARRANGE
    const user = userEvent.setup()
    api.get.mockResolvedValueOnce({
      data: {
        data: [{ id_marca: 1, nombre_marca: 'Puma' }],
        meta: { total: 1, lastPage: 1 },
      },
    })

    render(<Marcas />)
    expect(await screen.findByText('Puma')).toBeInTheDocument()

    // 2. ACT
    // Abrimos confirmación de borrado y presionamos Cancelar
    await user.click(screen.getByRole('button', { name: /borrar/i }))
    expect(screen.getByText('¿Eliminar la marca "Puma"?')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /cancelar/i }))

    // 3. ASSERT
    // Comprobamos que el modal se cerró y no se llamó a DELETE
    expect(screen.queryByText('¿Eliminar la marca "Puma"?')).not.toBeInTheDocument()
    expect(api.delete).not.toHaveBeenCalled()
  })

  it('muestra mensaje de error si el servidor rechaza la creación de una marca', async () => {
    // 1. ARRANGE
    const user = userEvent.setup()
    api.get.mockResolvedValueOnce({
      data: { data: [], meta: { total: 0, lastPage: 1 } },
    })
    api.post.mockRejectedValueOnce({
      response: { data: { message: 'La marca ya se encuentra registrada' } },
    })

    render(<Marcas />)
    await screen.findByText('No hay marcas registradas.')

    // 2. ACT
    // Intentamos crear una marca que el backend rechaza
    await user.click(screen.getByRole('button', { name: /nueva marca/i }))
    await user.type(screen.getByPlaceholderText(/Ej: Puma, Reebok, Nike.../i), 'Nike')
    await user.click(screen.getByRole('button', { name: /guardar marca/i }))

    // 3. ASSERT
    // Debe mostrarse el error devuelto por el servidor dentro del modal
    expect(await screen.findByText('La marca ya se encuentra registrada')).toBeInTheDocument()
  })

  it('muestra toast de error si el servidor rechaza la eliminación por tener zapatos asociados', async () => {
    // 1. ARRANGE
    const user = userEvent.setup()
    api.get.mockResolvedValueOnce({
      data: {
        data: [{ id_marca: 1, nombre_marca: 'Nike' }],
        meta: { total: 1, lastPage: 1 },
      },
    })
    api.delete.mockRejectedValueOnce({
      response: { data: { message: 'No se puede eliminar la marca porque tiene modelos asociados' } },
    })

    render(<Marcas />)
    expect(await screen.findByText('Nike')).toBeInTheDocument()

    // 2. ACT
    // Confirmamos la eliminación de la marca
    await user.click(screen.getByRole('button', { name: /borrar/i }))
    await user.click(screen.getByRole('button', { name: /sí, eliminar marca/i }))

    // 3. ASSERT
    // Comprobamos que el mensaje de error del backend aparezca en el toast
    expect(
      await screen.findByText('No se puede eliminar la marca porque tiene modelos asociados')
    ).toBeInTheDocument()
  })

  it('muestra toast de error si falla la inactivación de zapatos', async () => {
    // 1. ARRANGE
    const user = userEvent.setup()
    api.get.mockResolvedValueOnce({
      data: {
        data: [{ id_marca: 1, nombre_marca: 'Nike' }],
        meta: { total: 1, lastPage: 1 },
      },
    })
    api.patch.mockRejectedValueOnce({
      response: { data: { message: 'Error interno al inactivar modelos' } },
    })

    render(<Marcas />)
    expect(await screen.findByText('Nike')).toBeInTheDocument()

    // 2. ACT
    await user.click(screen.getByRole('button', { name: /^inactivar$/i }))
    await user.click(screen.getByRole('button', { name: /sí, inactivar zapatos/i }))

    // 3. ASSERT
    expect(await screen.findByText('Error interno al inactivar modelos')).toBeInTheDocument()
  })

  it('muestra toast de error si falla la reactivación de zapatos', async () => {
    // 1. ARRANGE: La marca está inactiva para que muestre el único botón contextual "Activar"
    const user = userEvent.setup()
    api.get.mockResolvedValueOnce({
      data: {
        data: [{ id_marca: 1, nombre_marca: 'Nike', activa: false }],
        meta: { total: 1, lastPage: 1 },
      },
    })
    api.patch.mockRejectedValueOnce({
      response: { data: { message: 'Error interno al reactivar modelos' } },
    })

    render(<Marcas />)
    expect(await screen.findByText('Nike')).toBeInTheDocument()
    expect(screen.getByText('Inactiva')).toBeInTheDocument()

    // 2. ACT
    await user.click(screen.getByRole('button', { name: /^activar$/i }))
    await user.click(screen.getByRole('button', { name: /sí, reactivar zapatos/i }))

    // 3. ASSERT
    expect(await screen.findByText('Error interno al reactivar modelos')).toBeInTheDocument()
  })

  it('cierra el modal de confirmación al hacer click fuera del cuadro de diálogo', async () => {
    // 1. ARRANGE
    const user = userEvent.setup()
    api.get.mockResolvedValueOnce({
      data: {
        data: [{ id_marca: 1, nombre_marca: 'Puma' }],
        meta: { total: 1, lastPage: 1 },
      },
    })

    render(<Marcas />)
    expect(await screen.findByText('Puma')).toBeInTheDocument()

    // 2. ACT
    // Abrimos el modal y hacemos click en el fondo oscuro exterior
    await user.click(screen.getByRole('button', { name: /borrar/i }))
    const modalBackdrop = screen.getByText('¿Eliminar la marca "Puma"?').closest('.fixed')
    await user.click(modalBackdrop)

    // 3. ASSERT
    expect(screen.queryByText('¿Eliminar la marca "Puma"?')).not.toBeInTheDocument()
  })

  it('permite cerrar el toast de notificación presionando la cruz', async () => {
    // 1. ARRANGE
    const user = userEvent.setup()
    api.get.mockResolvedValueOnce({
      data: { data: [], meta: { total: 0, lastPage: 1 } },
    })
    api.post.mockResolvedValueOnce({
      data: { id_marca: 1, nombre_marca: 'Puma' },
    })
    api.get.mockResolvedValueOnce({
      data: { data: [{ id_marca: 1, nombre_marca: 'Puma' }], meta: { total: 1, lastPage: 1 } },
    })

    render(<Marcas />)
    await screen.findByText('No hay marcas registradas.')

    // Creamos una marca para que aparezca el toast
    await user.click(screen.getByRole('button', { name: /nueva marca/i }))
    await user.type(screen.getByPlaceholderText(/Ej: Puma, Reebok, Nike.../i), 'Puma')
    await user.click(screen.getByRole('button', { name: /guardar marca/i }))

    expect(await screen.findByText(/Marca "Puma" creada exitosamente./i)).toBeInTheDocument()

    // 2. ACT
    // Hacemos click en la cruz del toast
    const closeToastButton = screen.getByRole('button', { name: /cerrar notificación/i })
    await user.click(closeToastButton)

    // 3. ASSERT
    expect(screen.queryByText(/Marca "Puma" creada exitosamente./i)).not.toBeInTheDocument()
  })

  it('permite cambiar el tamaño de página y solicita los datos con el nuevo límite', async () => {
    // 1. ARRANGE
    const user = userEvent.setup()
    api.get.mockResolvedValueOnce({
      data: {
        data: [{ id_marca: 1, nombre_marca: 'Marca 1' }],
        meta: { total: 30, lastPage: 3 },
      },
    })
    api.get.mockResolvedValueOnce({
      data: {
        data: [{ id_marca: 1, nombre_marca: 'Marca 1' }],
        meta: { total: 30, lastPage: 2 },
      },
    })

    render(<Marcas />)
    expect(await screen.findByText('Marca 1')).toBeInTheDocument()

    // 2. ACT
    // Elegimos 20 registros por página en el selector
    const select = screen.getByRole('combobox')
    await user.selectOptions(select, '20')

    // 3. ASSERT
    // Comprobamos que llamó a la API con limit=20
    await waitFor(() => {
      expect(api.get).toHaveBeenCalledWith('/marcas?page=1&limit=20', expect.any(Object))
    })
  })

  it('retrocede de página si se elimina el único registro de una página posterior a la primera', async () => {
    // 1. ARRANGE
    const user = userEvent.setup()
    api.get.mockResolvedValueOnce({
      data: {
        data: [{ id_marca: 1, nombre_marca: 'Marca P1' }],
        meta: { total: 2, lastPage: 2 },
      },
    })
    api.get.mockResolvedValueOnce({
      data: {
        data: [{ id_marca: 2, nombre_marca: 'Marca P2' }],
        meta: { total: 2, lastPage: 2 },
      },
    })
    api.delete.mockResolvedValueOnce({ data: { message: 'Ok' } })
    api.get.mockResolvedValueOnce({
      data: {
        data: [{ id_marca: 1, nombre_marca: 'Marca P1' }],
        meta: { total: 1, lastPage: 1 },
      },
    })

    render(<Marcas />)
    expect(await screen.findByText('Marca P1')).toBeInTheDocument()

    // Navegamos a la página 2
    await user.click(screen.getByRole('button', { name: /siguiente/i }))
    expect(await screen.findByText('Marca P2')).toBeInTheDocument()

    // 2. ACT
    // Borramos el único registro que había en la página 2
    await user.click(screen.getByRole('button', { name: /borrar/i }))
    await user.click(screen.getByRole('button', { name: /sí, eliminar marca/i }))

    // 3. ASSERT
    // El sistema retrocede automáticamente a la página 1
    await waitFor(() => {
      expect(api.get).toHaveBeenCalledWith('/marcas?page=1&limit=10', expect.any(Object))
    })
  })
})
