import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import Categorias from './Categorias'
import api from '../api/axiosConfig'

/**
 * la tarea de esta página es:
 * Administrar el catálogo de categorías del sistema:
 * - Listar las categorías con paginación y buscador en tiempo real.
 * - Crear nuevas categorías mediante un modal con validaciones.
 * - Editar categorías existentes.
 * - Eliminar categorías (con modal de confirmación de impacto).
 * - Inactivar o reactivar masivamente los modelos de zapatos de una categoría.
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

describe('Página Categorías', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('muestra el estado de carga y luego lista las categorías devueltas por la API', async () => {
    // 1. ARRANGE
    // Preparamos dos categorías de ejemplo
    api.get.mockResolvedValueOnce({
      data: {
        data: [
          { id_categoria: 1, nombre_categoria: 'Zapatillas' },
          { id_categoria: 2, nombre_categoria: 'Botas' },
        ],
        meta: { total: 2, lastPage: 1 },
      },
    })

    // 2. ACT
    render(<Categorias />)

    // 3. ASSERT
    // Al principio debe verse el spinner de carga
    expect(screen.getByText(/Cargando categorías desde la base de datos.../i)).toBeInTheDocument()

    // Luego de completarse la petición, se deben mostrar las categorías en la tabla
    expect(await screen.findByText('Zapatillas')).toBeInTheDocument()
    expect(screen.getByText('Botas')).toBeInTheDocument()
    expect(screen.getByText('#1')).toBeInTheDocument()
    expect(screen.getByText('#2')).toBeInTheDocument()
  })

  it('muestra mensaje cuando no hay categorías registradas', async () => {
    // 1. ARRANGE
    api.get.mockResolvedValueOnce({
      data: {
        data: [],
        meta: { total: 0, lastPage: 1 },
      },
    })

    // 2. ACT
    render(<Categorias />)

    // 3. ASSERT
    expect(await screen.findByText('No hay categorías registradas.')).toBeInTheDocument()
    expect(screen.getByText(/Hacé clic en "\+ Nueva Categoría"/i)).toBeInTheDocument()
  })

  it('muestra mensaje de error y permite reintentar si la API falla', async () => {
    // 1. ARRANGE
    const user = userEvent.setup()
    api.get
      .mockRejectedValueOnce(new Error('Network error'))
      .mockResolvedValueOnce({
        data: {
          data: [{ id_categoria: 1, nombre_categoria: 'Sandalias' }],
          meta: { total: 1, lastPage: 1 },
        },
      })

    render(<Categorias />)

    // 3. ASSERT inicial
    expect(
      await screen.findByText('No se pudo conectar con el servidor para obtener las categorías.')
    ).toBeInTheDocument()

    // 2. ACT
    // Presionamos Reintentar
    await user.click(screen.getByRole('button', { name: /reintentar/i }))

    // 3. ASSERT final
    expect(await screen.findByText('Sandalias')).toBeInTheDocument()
  })

  it('filtra las categorías en el servidor por nombre o ID y permite limpiar el buscador', async () => {
    const user = userEvent.setup()
    api.get
      .mockResolvedValueOnce({
        data: {
          data: [
            { id_categoria: 10, nombre_categoria: 'Zapatillas', activa: true },
            { id_categoria: 20, nombre_categoria: 'Mocasines', activa: true },
          ],
          meta: { total: 2, lastPage: 1 },
        },
      })
      .mockResolvedValueOnce({
        data: {
          data: [{ id_categoria: 10, nombre_categoria: 'Zapatillas', activa: true }],
          meta: { total: 1, lastPage: 1 },
        },
      })
      .mockResolvedValueOnce({
        data: {
          data: [
            { id_categoria: 10, nombre_categoria: 'Zapatillas', activa: true },
            { id_categoria: 20, nombre_categoria: 'Mocasines', activa: true },
          ],
          meta: { total: 2, lastPage: 1 },
        },
      })

    render(<Categorias />)
    expect(await screen.findByText('Zapatillas')).toBeInTheDocument()
    expect(screen.getByText('Mocasines')).toBeInTheDocument()

    const searchInput = screen.getByPlaceholderText(/Buscar categoría por nombre o por ID.../i)
    await user.type(searchInput, 'Zapat')

    await waitFor(() => {
      expect(api.get).toHaveBeenCalledWith(
        '/categorias?page=1&limit=10&search=Zapat',
        expect.any(Object),
      )
    })
    expect(screen.getByText('Zapatillas')).toBeInTheDocument()
    expect(screen.queryByText('Mocasines')).not.toBeInTheDocument()

    await user.click(screen.getByTitle('Limpiar búsqueda'))

    expect(await screen.findByText('Mocasines')).toBeInTheDocument()
    expect(screen.getByText('Zapatillas')).toBeInTheDocument()
  })

  it('muestra mensaje informativo cuando el filtro de búsqueda no encuentra coincidencias', async () => {
    const user = userEvent.setup()
    api.get
      .mockResolvedValueOnce({
        data: {
          data: [{ id_categoria: 1, nombre_categoria: 'Zapatillas', activa: true }],
          meta: { total: 1, lastPage: 1 },
        },
      })
      .mockResolvedValueOnce({
        data: {
          data: [],
          meta: { total: 0, lastPage: 1 },
        },
      })

    render(<Categorias />)
    expect(await screen.findByText('Zapatillas')).toBeInTheDocument()

    const searchInput = screen.getByPlaceholderText(/Buscar categoría por nombre o por ID.../i)
    await user.type(searchInput, 'Inexistente')

    expect(
      await screen.findByText('No se encontraron categorías para "Inexistente".')
    ).toBeInTheDocument()
  })

  it('permite crear una categoría exitosamente mediante el modal', async () => {
    // 1. ARRANGE
    const user = userEvent.setup()
    api.get.mockResolvedValueOnce({
      data: { data: [], meta: { total: 0, lastPage: 1 } },
    })
    api.post.mockResolvedValueOnce({
      data: { id_categoria: 5, nombre_categoria: 'Ojotas' },
    })
    api.get.mockResolvedValueOnce({
      data: {
        data: [{ id_categoria: 5, nombre_categoria: 'Ojotas' }],
        meta: { total: 1, lastPage: 1 },
      },
    })

    render(<Categorias />)
    await screen.findByText('No hay categorías registradas.')

    // 2. ACT
    // Abrimos modal de creación y enviamos formulario
    await user.click(screen.getByRole('button', { name: /nueva categoría/i }))
    expect(screen.getByRole('heading', { name: /nueva categoría/i })).toBeInTheDocument()

    const inputNombre = screen.getByPlaceholderText(/Ej: Zapatillas, Botas, Sandalias.../i)
    await user.type(inputNombre, 'Ojotas')
    await user.click(screen.getByRole('button', { name: /guardar categoría/i }))

    // 3. ASSERT
    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith('/categorias', { nombre_categoria: 'Ojotas' })
    })
    expect(await screen.findByText(/Categoría "Ojotas" creada exitosamente./i)).toBeInTheDocument()
  })

  it('muestra error de validación si se intenta guardar una categoría con el campo vacío', async () => {
    // 1. ARRANGE
    const user = userEvent.setup()
    api.get.mockResolvedValueOnce({
      data: { data: [], meta: { total: 0, lastPage: 1 } },
    })

    render(<Categorias />)
    await screen.findByText('No hay categorías registradas.')

    // 2. ACT
    await user.click(screen.getByRole('button', { name: /nueva categoría/i }))
    await user.click(screen.getByRole('button', { name: /guardar categoría/i }))

    // 3. ASSERT
    expect(api.post).not.toHaveBeenCalled()
    expect(screen.getByText('Faltan completar campos obligatorios')).toBeInTheDocument()
  })

  it('muestra mensaje de error si el servidor rechaza la creación de una categoría', async () => {
    // 1. ARRANGE
    const user = userEvent.setup()
    api.get.mockResolvedValueOnce({
      data: { data: [], meta: { total: 0, lastPage: 1 } },
    })
    api.post.mockRejectedValueOnce({
      response: { data: { message: 'La categoría ya se encuentra registrada' } },
    })

    render(<Categorias />)
    await screen.findByText('No hay categorías registradas.')

    // 2. ACT
    await user.click(screen.getByRole('button', { name: /nueva categoría/i }))
    await user.type(screen.getByPlaceholderText(/Ej: Zapatillas, Botas, Sandalias.../i), 'Botas')
    await user.click(screen.getByRole('button', { name: /guardar categoría/i }))

    // 3. ASSERT
    expect(await screen.findByText('La categoría ya se encuentra registrada')).toBeInTheDocument()
  })

  it('permite cerrar el modal de creación sin guardar al presionar Cancelar', async () => {
    // 1. ARRANGE
    const user = userEvent.setup()
    api.get.mockResolvedValueOnce({
      data: { data: [], meta: { total: 0, lastPage: 1 } },
    })

    render(<Categorias />)
    await screen.findByText('No hay categorías registradas.')

    // 2. ACT
    await user.click(screen.getByRole('button', { name: /nueva categoría/i }))
    expect(screen.getByRole('heading', { name: /nueva categoría/i })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /cancelar/i }))

    // 3. ASSERT
    expect(screen.queryByRole('heading', { name: /nueva categoría/i })).not.toBeInTheDocument()
    expect(api.post).not.toHaveBeenCalled()
  })

  it('permite editar una categoría existente y actualiza la fila', async () => {
    // 1. ARRANGE
    const user = userEvent.setup()
    api.get.mockResolvedValueOnce({
      data: {
        data: [{ id_categoria: 1, nombre_categoria: 'Zapatillas' }],
        meta: { total: 1, lastPage: 1 },
      },
    })
    api.patch.mockResolvedValueOnce({
      data: { id_categoria: 1, nombre_categoria: 'Zapatillas Deportivas' },
    })

    render(<Categorias />)
    expect(await screen.findByText('Zapatillas')).toBeInTheDocument()

    // 2. ACT
    await user.click(screen.getByRole('button', { name: /editar/i }))
    expect(screen.getByRole('heading', { name: /editar categoría/i })).toBeInTheDocument()

    const inputNombre = screen.getByPlaceholderText(/Ej: Zapatillas, Botas, Sandalias.../i)
    expect(inputNombre).toHaveValue('Zapatillas')

    await user.clear(inputNombre)
    await user.type(inputNombre, 'Zapatillas Deportivas')
    await user.click(screen.getByRole('button', { name: /actualizar/i }))

    // 3. ASSERT
    await waitFor(() => {
      expect(api.patch).toHaveBeenCalledWith('/categorias/1', { nombre_categoria: 'Zapatillas Deportivas' })
    })
    expect(await screen.findByText('Zapatillas Deportivas')).toBeInTheDocument()
    expect(screen.getByText(/Categoría actualizada a "Zapatillas Deportivas"./i)).toBeInTheDocument()
  })

  it('permite eliminar una categoría tras confirmar en el modal', async () => {
    // 1. ARRANGE
    const user = userEvent.setup()
    api.get.mockResolvedValueOnce({
      data: {
        data: [{ id_categoria: 1, nombre_categoria: 'CategoríaABorrar' }],
        meta: { total: 1, lastPage: 1 },
      },
    })
    api.delete.mockResolvedValueOnce({ data: { message: 'Eliminada' } })
    api.get.mockResolvedValueOnce({
      data: { data: [], meta: { total: 0, lastPage: 1 } },
    })

    render(<Categorias />)
    expect(await screen.findByText('CategoríaABorrar')).toBeInTheDocument()

    // 2. ACT
    await user.click(screen.getByRole('button', { name: /borrar/i }))
    expect(screen.getByText('¿Eliminar la categoría "CategoríaABorrar"?')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /sí, eliminar categoría/i }))

    // 3. ASSERT
    await waitFor(() => {
      expect(api.delete).toHaveBeenCalledWith('/categorias/1')
    })
    expect(await screen.findByText(/Categoría "CategoríaABorrar" eliminada exitosamente./i)).toBeInTheDocument()
  })

  it('permite cerrar el modal de confirmación sin ejecutar la acción (Cancelar y Backdrop)', async () => {
    // 1. ARRANGE
    const user = userEvent.setup()
    api.get.mockResolvedValueOnce({
      data: {
        data: [{ id_categoria: 1, nombre_categoria: 'Botas' }],
        meta: { total: 1, lastPage: 1 },
      },
    })

    render(<Categorias />)
    expect(await screen.findByText('Botas')).toBeInTheDocument()

    // 2. ACT (Cancelar con botón)
    await user.click(screen.getByRole('button', { name: /borrar/i }))
    expect(screen.getByText('¿Eliminar la categoría "Botas"?')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /cancelar/i }))

    // 3. ASSERT (Modal cerrado sin llamada a DELETE)
    expect(screen.queryByText('¿Eliminar la categoría "Botas"?')).not.toBeInTheDocument()
    expect(api.delete).not.toHaveBeenCalled()

    // ACT 2 (Cerrar clickeando en el backdrop)
    await user.click(screen.getByRole('button', { name: /borrar/i }))
    const modalBackdrop = screen.getByText('¿Eliminar la categoría "Botas"?').closest('.fixed')
    await user.click(modalBackdrop)

    // ASSERT 2
    expect(screen.queryByText('¿Eliminar la categoría "Botas"?')).not.toBeInTheDocument()
  })

  it('muestra toast de error si el servidor rechaza la eliminación por tener zapatos asociados', async () => {
    // 1. ARRANGE
    const user = userEvent.setup()
    api.get.mockResolvedValueOnce({
      data: {
        data: [{ id_categoria: 1, nombre_categoria: 'Botas' }],
        meta: { total: 1, lastPage: 1 },
      },
    })
    api.delete.mockRejectedValueOnce({
      response: { data: { message: 'No se puede eliminar la categoría porque tiene modelos asociados' } },
    })

    render(<Categorias />)
    expect(await screen.findByText('Botas')).toBeInTheDocument()

    // 2. ACT
    await user.click(screen.getByRole('button', { name: /borrar/i }))
    await user.click(screen.getByRole('button', { name: /sí, eliminar categoría/i }))

    // 3. ASSERT
    expect(
      await screen.findByText('No se puede eliminar la categoría porque tiene modelos asociados')
    ).toBeInTheDocument()
  })

  it('permite inactivar y reactivar masivamente los zapatos de una categoría', async () => {
    // 1. ARRANGE
    const user = userEvent.setup()
    api.get.mockResolvedValueOnce({
      data: {
        data: [{ id_categoria: 7, nombre_categoria: 'Pantuflas' }],
        meta: { total: 1, lastPage: 1 },
      },
    })
    api.patch.mockResolvedValueOnce({
      data: { zapatosInactivados: 3 },
    })
    api.patch.mockResolvedValueOnce({
      data: { zapatosReactivados: 3 },
    })

    render(<Categorias />)
    expect(await screen.findByText('Pantuflas')).toBeInTheDocument()

    // 2. ACT (Inactivar)
    await user.click(screen.getByRole('button', { name: /^inactivar$/i }))
    expect(screen.getByText('¿Inactivar zapatos de "Pantuflas"?')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /sí, inactivar zapatos/i }))

    // 3. ASSERT (Inactivar)
    await waitFor(() => {
      expect(api.patch).toHaveBeenCalledWith('/categorias/7/inactivar-zapatos')
    })
    expect(
      await screen.findByText(/Zapatos de "Pantuflas" inactivados. Modelos ocultados del catálogo: 3./i)
    ).toBeInTheDocument()

    // 2. ACT 2 (Reactivar)
    await user.click(screen.getByRole('button', { name: /^activar$/i }))
    expect(screen.getByText('¿Reactivar zapatos de "Pantuflas"?')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /sí, reactivar zapatos/i }))

    // 3. ASSERT (Reactivar)
    await waitFor(() => {
      expect(api.patch).toHaveBeenCalledWith('/categorias/7/activar-zapatos')
    })
    expect(
      await screen.findByText(/Zapatos de "Pantuflas" reactivados. Modelos restaurados en catálogo: 3./i)
    ).toBeInTheDocument()
  })

  it('muestra toast de error si falla la inactivación o reactivación de zapatos', async () => {
    const user = userEvent.setup()
    api.get.mockResolvedValueOnce({
      data: {
        data: [
          { id_categoria: 1, nombre_categoria: 'Botas', activa: true },
          { id_categoria: 2, nombre_categoria: 'Ojotas', activa: false },
        ],
        meta: { total: 2, lastPage: 1 },
      },
    })
    api.patch.mockRejectedValueOnce({
      response: { data: { message: 'Error interno al inactivar modelos' } },
    })
    api.patch.mockRejectedValueOnce({
      response: { data: { message: 'Error interno al reactivar modelos' } },
    })

    render(<Categorias />)
    expect(await screen.findByText('Botas')).toBeInTheDocument()
    expect(screen.getByText('Ojotas')).toBeInTheDocument()

    // 2. ACT (Inactivar en la fila activa con fallo)
    await user.click(screen.getByRole('button', { name: /^inactivar$/i }))
    await user.click(screen.getByRole('button', { name: /sí, inactivar zapatos/i }))

    // 3. ASSERT
    expect(await screen.findByText('Error interno al inactivar modelos')).toBeInTheDocument()

    // ACT 2 (Reactivar en la fila inactiva con fallo)
    await user.click(screen.getByRole('button', { name: /^activar$/i }))
    await user.click(screen.getByRole('button', { name: /sí, reactivar zapatos/i }))

    // ASSERT 2
    expect(await screen.findByText('Error interno al reactivar modelos')).toBeInTheDocument()
  })

  it('permite cerrar el toast de notificación presionando la cruz', async () => {
    // 1. ARRANGE
    const user = userEvent.setup()
    api.get.mockResolvedValueOnce({
      data: { data: [], meta: { total: 0, lastPage: 1 } },
    })
    api.post.mockResolvedValueOnce({
      data: { id_categoria: 1, nombre_categoria: 'Botines' },
    })
    api.get.mockResolvedValueOnce({
      data: { data: [{ id_categoria: 1, nombre_categoria: 'Botines' }], meta: { total: 1, lastPage: 1 } },
    })

    render(<Categorias />)
    await screen.findByText('No hay categorías registradas.')

    await user.click(screen.getByRole('button', { name: /nueva categoría/i }))
    await user.type(screen.getByPlaceholderText(/Ej: Zapatillas, Botas, Sandalias.../i), 'Botines')
    await user.click(screen.getByRole('button', { name: /guardar categoría/i }))

    expect(await screen.findByText(/Categoría "Botines" creada exitosamente./i)).toBeInTheDocument()

    // 2. ACT
    const closeToastButton = screen.getByRole('button', { name: /cerrar notificación/i })
    await user.click(closeToastButton)

    // 3. ASSERT
    expect(screen.queryByText(/Categoría "Botines" creada exitosamente./i)).not.toBeInTheDocument()
  })

  it('permite cambiar de página navegando con el componente de paginación', async () => {
    // 1. ARRANGE
    const user = userEvent.setup()
    api.get.mockResolvedValueOnce({
      data: {
        data: [{ id_categoria: 1, nombre_categoria: 'Cat Pagina 1' }],
        meta: { total: 20, lastPage: 2 },
      },
    })
    api.get.mockResolvedValueOnce({
      data: {
        data: [{ id_categoria: 2, nombre_categoria: 'Cat Pagina 2' }],
        meta: { total: 20, lastPage: 2 },
      },
    })

    render(<Categorias />)
    expect(await screen.findByText('Cat Pagina 1')).toBeInTheDocument()

    // 2. ACT
    const nextButton = screen.getByRole('button', { name: /siguiente/i })
    await user.click(nextButton)

    // 3. ASSERT
    await waitFor(() => {
      expect(api.get).toHaveBeenCalledWith('/categorias?page=2&limit=10', expect.any(Object))
    })
    expect(await screen.findByText('Cat Pagina 2')).toBeInTheDocument()
  })

  it('permite cambiar el tamaño de página y solicita los datos con el nuevo límite', async () => {
    // 1. ARRANGE
    const user = userEvent.setup()
    api.get.mockResolvedValueOnce({
      data: {
        data: [{ id_categoria: 1, nombre_categoria: 'Cat 1' }],
        meta: { total: 30, lastPage: 3 },
      },
    })
    api.get.mockResolvedValueOnce({
      data: {
        data: [{ id_categoria: 1, nombre_categoria: 'Cat 1' }],
        meta: { total: 30, lastPage: 2 },
      },
    })

    render(<Categorias />)
    expect(await screen.findByText('Cat 1')).toBeInTheDocument()

    // 2. ACT
    const select = screen.getByRole('combobox')
    await user.selectOptions(select, '20')

    // 3. ASSERT
    await waitFor(() => {
      expect(api.get).toHaveBeenCalledWith('/categorias?page=1&limit=20', expect.any(Object))
    })
  })

  it('retrocede de página si se elimina el único registro de una página posterior a la primera', async () => {
    // 1. ARRANGE
    const user = userEvent.setup()
    api.get.mockResolvedValueOnce({
      data: {
        data: [{ id_categoria: 1, nombre_categoria: 'Cat P1' }],
        meta: { total: 2, lastPage: 2 },
      },
    })
    api.get.mockResolvedValueOnce({
      data: {
        data: [{ id_categoria: 2, nombre_categoria: 'Cat P2' }],
        meta: { total: 2, lastPage: 2 },
      },
    })
    api.delete.mockResolvedValueOnce({ data: { message: 'Ok' } })
    api.get.mockResolvedValueOnce({
      data: {
        data: [{ id_categoria: 1, nombre_categoria: 'Cat P1' }],
        meta: { total: 1, lastPage: 1 },
      },
    })

    render(<Categorias />)
    expect(await screen.findByText('Cat P1')).toBeInTheDocument()

    // Avanzamos a página 2
    await user.click(screen.getByRole('button', { name: /siguiente/i }))
    expect(await screen.findByText('Cat P2')).toBeInTheDocument()

    // 2. ACT
    // Borramos el único registro de la página 2
    await user.click(screen.getByRole('button', { name: /borrar/i }))
    await user.click(screen.getByRole('button', { name: /sí, eliminar categoría/i }))

    // 3. ASSERT
    await waitFor(() => {
      expect(api.get).toHaveBeenCalledWith('/categorias?page=1&limit=10', expect.any(Object))
    })
  })
})

