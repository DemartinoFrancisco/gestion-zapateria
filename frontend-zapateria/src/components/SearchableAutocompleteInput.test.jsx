import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, fireEvent, act } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import SearchableAutocompleteInput from './SearchableAutocompleteInput'
import api from '../api/axiosConfig'

/**
 * la tarea de este componente es:
 * Buscar y seleccionar marcas, categorías o zapatos con autocompletado en vivo:
 * - Al hacer click en el input o en la flechita, abre el menú desplegable.
 * - Consulta a la API para traer las opciones.
 * - Limita las sugerencias en pantalla a un máximo (3 por defecto).
 * - Cuando el usuario tipea, filtra en vivo con un retardo de 150ms a proposito para no hacer peticiones en cada milisegundo que el usuarioe escribe (debounce).
 * - Al hacer click en una opción, selecciona el ID numérico y el nombre.
 * - Si el usuario ya tenía una opción elegida y vuelve a tipear, desvincula el ID.
 * - Permite limpiar el campo con el botón (X).
 * - Se cierra si el usuario presiona 'Escape' o hace click afuera.
 */

// Mock de Axios para no hacer peticiones de red reales
vi.mock('../api/axiosConfig', () => ({
  default: {
    get: vi.fn(),
  },
}))

describe('SearchableAutocompleteInput component', () => {

  // Antes de cada test, limpiamos los registros de llamadas a la API
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('renderiza label, required, placeholder y badge correctamente', () => {
    // 1. ARRANGE
    // Configuramos label, asterisco requerido, badge y placeholder
    render(
      <SearchableAutocompleteInput
        label="Marca"
        required={true}
        badge="Catálogo"
        placeholder="Seleccione marca"
      />
    )

    // 2. ACT
    // Componente estático

    // 3. ASSERT
    // Comprobamos que todos los textos y el placeholder aparezcan en el DOM
    expect(screen.getByText('Marca')).toBeInTheDocument()
    expect(screen.getByText('*')).toBeInTheDocument()
    expect(screen.getByText('Catálogo')).toBeInTheDocument()
    expect(screen.getByPlaceholderText('Seleccione marca')).toBeInTheDocument()
  })

  it('muestra mensaje de error cuando se le pasa la prop error', () => {
    // 1. ARRANGE
    // Le pasamos el mensaje de error por props
    render(
      <SearchableAutocompleteInput
        label="Categoría"
        error="La categoría es obligatoria"
      />
    )

    // 2. ACT
    // Componente estático

    // 3. ASSERT
    // Comprobamos que se muestre el texto de error
    expect(screen.getByText('La categoría es obligatoria')).toBeInTheDocument()
  })

  it('se comporta correctamente en estado disabled', () => {
    // 1. ARRANGE
    // Input bloqueado con placeholder especial
    render(
      <SearchableAutocompleteInput
        label="Modelo"
        disabled={true}
        disabledPlaceholder="Seleccione marca primero..."
      />
    )

    // 2. ACT
    // Componente estático

    // 3. ASSERT
    // Comprobamos que el input esté deshabilitado en el DOM
    const input = screen.getByPlaceholderText('Seleccione marca primero...')
    expect(input).toBeDisabled()
  })

  it('consulta la API y lista sugerencias al enfocar el input', async () => {
    // 1. ARRANGE
    // Preparamos 4 marcas de prueba devueltas por el mock de la API
    const mockData = [
      { id: 1, name: 'Nike' },
      { id: 2, name: 'Adidas' },
      { id: 3, name: 'Puma' },
      { id: 4, name: 'Reebok' },
    ]
    api.get.mockResolvedValueOnce({ data: mockData })

    render(
      <SearchableAutocompleteInput
        endpoint="/marcas"
        label="Marca"
        placeholder="Buscar marca..."
      />
    )

    // 2. ACT
    // El usuario hace click en el input para buscar
    const input = screen.getByPlaceholderText('Buscar marca...')
    await userEvent.click(input)

    // 3. ASSERT
    // Comprobamos la llamada a la API y que solo muestre las primeras 3 sugerencias
    await waitFor(() => {
      expect(api.get).toHaveBeenCalledWith(
        '/marcas',
        expect.objectContaining({
          params: expect.objectContaining({ limit: 20 }),
        })
      )
    })

    expect(await screen.findByText('Nike')).toBeInTheDocument()
    expect(screen.getByText('Adidas')).toBeInTheDocument()
    expect(screen.getByText('Puma')).toBeInTheDocument()
    expect(screen.queryByText('Reebok')).not.toBeInTheDocument()
  })

  it('abre y cierra el desplegable al hacer click en el botón de la flecha', async () => {
    // 1. ARRANGE
    // Preparamos datos en la API y el componente
    const user = userEvent.setup()
    api.get.mockResolvedValueOnce({
      data: [{ id: 1, name: 'Nike' }],
    })

    render(
      <SearchableAutocompleteInput
        endpoint="/marcas"
        label="Marca"
      />
    )

    // 2. ACT
    // Click en la flecha para abrir y luego click para cerrar
    const toggleButton = screen.getByTitle('Ver sugerencias')
    await user.click(toggleButton)

    // 3. ASSERT
    // Primero comprobamos que abrió
    expect(await screen.findByText('Nike')).toBeInTheDocument()

    // Cerramos
    await user.click(toggleButton)

    // Comprobamos que cerró
    expect(screen.queryByText('Nike')).not.toBeInTheDocument()
  })

  it('selecciona una sugerencia al hacer click sobre ella', async () => {
    // 1. ARRANGE
    // Preparamos funciones espía y datos de la API
    const user = userEvent.setup()
    const handleSelect = vi.fn()
    const handleTextChange = vi.fn()

    const mockData = [
      { id: 10, name: 'Deportivo' },
      { id: 20, name: 'Formal' },
    ]
    api.get.mockResolvedValueOnce({ data: mockData })

    render(
      <SearchableAutocompleteInput
        endpoint="/categorias"
        label="Categoría"
        onSelect={handleSelect}
        onTextChange={handleTextChange}
      />
    )

    // 2. ACT
    // El usuario abre las opciones y hace click en "Deportivo"
    const input = screen.getByRole('textbox')
    await user.click(input)

    const option = await screen.findByText('Deportivo')
    await user.click(option)

    // 3. ASSERT
    // Comprobamos que envió el ID 10 y el texto correspondiente
    expect(handleSelect).toHaveBeenCalledWith({
      id: 10,
      name: 'Deportivo',
      item: mockData[0],
    })
    expect(handleTextChange).toHaveBeenCalledWith('Deportivo')
  })

  it('desvincula el ID si el usuario escribe en un campo que ya tenía idValue', async () => {
    // 1. ARRANGE
    // Ya tenía una marca seleccionada (ID 5)
    const user = userEvent.setup()
    const handleSelect = vi.fn()
    const handleTextChange = vi.fn()

    render(
      <SearchableAutocompleteInput
        label="Marca"
        idValue="5"
        textValue="Nike"
        onSelect={handleSelect}
        onTextChange={handleTextChange}
      />
    )

    // 2. ACT
    // El usuario agrega una letra al texto
    const input = screen.getByRole('textbox')
    await user.type(input, 'x')

    // 3. ASSERT
    // Comprobamos que desvincula el ID reseteándolo a vacío
    expect(handleSelect).toHaveBeenCalledWith({
      id: '',
      name: 'Nikex',
      item: null,
    })
    expect(handleTextChange).toHaveBeenCalledWith('Nikex')
  })

  it('limpia el valor al presionar el botón de limpiar (ícono X)', async () => {
    // 1. ARRANGE
    // Hay un valor cargado en el campo
    const user = userEvent.setup()
    const handleSelect = vi.fn()
    const handleTextChange = vi.fn()

    render(
      <SearchableAutocompleteInput
        label="Marca"
        idValue="1"
        textValue="Adidas"
        onSelect={handleSelect}
        onTextChange={handleTextChange}
      />
    )

    // 2. ACT
    // El usuario presiona el botón Limpiar
    const clearButton = screen.getByTitle('Limpiar')
    await user.click(clearButton)

    // 3. ASSERT
    // Comprobamos que se limpian tanto el ID como el texto
    expect(handleSelect).toHaveBeenCalledWith({
      id: '',
      name: '',
      item: null,
    })
    expect(handleTextChange).toHaveBeenCalledWith('')
  })

  it('muestra y permite seleccionar la opción opcional (optionalLabel)', async () => {
    // 1. ARRANGE
    // Pasamos la prop optionalLabel
    const user = userEvent.setup()
    const handleSelect = vi.fn()
    const handleTextChange = vi.fn()

    api.get.mockResolvedValueOnce({
      data: [{ id: 1, name: 'Nike' }],
    })

    render(
      <SearchableAutocompleteInput
        endpoint="/marcas"
        label="Marca"
        idValue="1"
        textValue="Nike"
        optionalLabel="-- Sin filtro de marca --"
        onSelect={handleSelect}
        onTextChange={handleTextChange}
      />
    )

    // 2. ACT
    // El usuario abre el menú y elige la opción opcional
    const input = screen.getByRole('textbox')
    await user.click(input)

    const optionalOption = await screen.findByText('-- Sin filtro de marca --')
    await user.click(optionalOption)

    // 3. ASSERT
    // Comprobamos que resetea la selección a vacío
    expect(handleSelect).toHaveBeenCalledWith({
      id: '',
      name: '',
      item: null,
    })
    expect(handleTextChange).toHaveBeenCalledWith('')
  })

  it('muestra mensaje de resultados vacíos cuando no hay coincidencias', async () => {
    // 1. ARRANGE
    // La API devuelve lista vacía
    api.get.mockResolvedValueOnce({ data: [] })

    render(
      <SearchableAutocompleteInput
        endpoint="/marcas"
        label="Marca"
        textValue="MarcaInexistente"
        emptyMessage="No se encontraron coincidencias para"
      />
    )

    // 2. ACT
    // El usuario abre el desplegable
    const input = screen.getByRole('textbox')
    await userEvent.click(input)

    // 3. ASSERT
    // Comprobamos el mensaje de sin coincidencias en el DOM
    expect(
      await screen.findByText(/No se encontraron coincidencias para "MarcaInexistente"/i)
    ).toBeInTheDocument()
  })

  it('cierra el menú de sugerencias al presionar la tecla Escape', async () => {
    // 1. ARRANGE
    // Desplegable abierto con datos
    const user = userEvent.setup()
    api.get.mockResolvedValueOnce({
      data: [{ id: 1, name: 'Botas' }],
    })

    render(
      <SearchableAutocompleteInput
        endpoint="/categorias"
        label="Categoría"
      />
    )

    const input = screen.getByRole('textbox')
    await user.click(input)
    expect(await screen.findByText('Botas')).toBeInTheDocument()

    // 2. ACT
    // El usuario presiona la tecla Escape
    await user.keyboard('{Escape}')

    // 3. ASSERT
    // Comprobamos que el menú se cerró
    expect(screen.queryByText('Botas')).not.toBeInTheDocument()
  })

  it('cierra el menú al hacer click fuera del componente', async () => {
    // 1. ARRANGE
    // Desplegable abierto y un elemento afuera
    const user = userEvent.setup()
    api.get.mockResolvedValueOnce({
      data: [{ id: 1, name: 'Zapatillas' }],
    })

    render(
      <div>
        <span data-testid="outside">Afuera</span>
        <SearchableAutocompleteInput
          endpoint="/categorias"
          label="Categoría"
        />
      </div>
    )

    const input = screen.getByRole('textbox')
    await user.click(input)
    expect(await screen.findByText('Zapatillas')).toBeInTheDocument()

    // 2. ACT
    // El usuario hace click en el elemento de afuera
    const outsideElement = screen.getByTestId('outside')
    await user.click(outsideElement)

    // 3. ASSERT
    // Comprobamos que el menú se cerró
    expect(screen.queryByText('Zapatillas')).not.toBeInTheDocument()
  })

  it('tolera fallos de la API sin arrojar excepciones no controladas', async () => {
    // 1. ARRANGE
    // La API devuelve un error
    const user = userEvent.setup()
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    api.get.mockRejectedValueOnce(new Error('Network error 500'))

    render(
      <SearchableAutocompleteInput
        endpoint="/marcas"
        label="Marca"
      />
    )

    // 2. ACT
    // El usuario intenta abrir el buscador
    const input = screen.getByRole('textbox')
    await user.click(input)

    // 3. ASSERT
    // Comprobamos que el error se maneja sin romper la aplicación
    await waitFor(() => {
      expect(consoleSpy).toHaveBeenCalled()
    })
    consoleSpy.mockRestore()
  })

  it('ejecuta la búsqueda con debounce real (una sola petición HTTP tras tipear rápido) y envía search al backend', async () => {
    vi.useFakeTimers()
    try {
      api.get.mockResolvedValue({
        data: {
          data: [{ id_marca: 1, nombre_marca: 'Nike Runner' }],
          meta: { total: 1, page: 1, lastPage: 1 },
        },
      })

      render(
        <SearchableAutocompleteInput
          endpoint="/marcas"
          idField="id_marca"
          nameField="nombre_marca"
          label="Marca"
        />
      )

      const input = screen.getByRole('textbox')
      fireEvent.change(input, { target: { value: 'N' } })
      fireEvent.change(input, { target: { value: 'Ni' } })
      fireEvent.change(input, { target: { value: 'Nik' } })

      // Antes de los 150ms no debe haber disparado ninguna petición por onChange
      expect(api.get).not.toHaveBeenCalled()

      await act(async () => {
        vi.advanceTimersByTime(160)
      })

      expect(api.get).toHaveBeenCalledTimes(1)
      expect(api.get).toHaveBeenCalledWith(
        '/marcas',
        expect.objectContaining({
          params: expect.objectContaining({ search: 'Nik' }),
        }),
      )
      expect(screen.getByText('Nike Runner')).toBeInTheDocument()
    } finally {
      vi.useRealTimers()
    }
  })

  it('permite navegar opciones con ArrowDown y ArrowUp, expone atributos ARIA (listbox/option/aria-selected) y selecciona con Enter', async () => {
    const user = userEvent.setup()
    const handleSelect = vi.fn()
    api.get.mockResolvedValueOnce({
      data: {
        data: [
          { id_marca: 1, nombre_marca: 'Nike' },
          { id_marca: 2, nombre_marca: 'Adidas' },
        ],
        meta: { total: 2, page: 1, lastPage: 1 },
      },
    })

    render(
      <SearchableAutocompleteInput
        endpoint="/marcas"
        idField="id_marca"
        nameField="nombre_marca"
        label="Marca"
        onSelect={handleSelect}
      />
    )

    const input = screen.getByRole('textbox')
    await user.click(input)
    expect(await screen.findByText('Adidas')).toBeInTheDocument()
    expect(screen.getByRole('listbox')).toBeInTheDocument()

    await user.keyboard('{ArrowDown}{ArrowDown}')
    const options = screen.getAllByRole('option')
    expect(options[1]).toHaveAttribute('aria-selected', 'true')

    await user.keyboard('{ArrowUp}')
    expect(options[0]).toHaveAttribute('aria-selected', 'true')

    await user.keyboard('{ArrowDown}{Enter}')
    expect(handleSelect).toHaveBeenCalledWith(
      expect.objectContaining({ id: 2, name: 'Adidas' }),
    )
  })

  it('aplica formateo personalizado si se pasa la prop formatOptionLabel', async () => {
    // 1. ARRANGE
    const user = userEvent.setup()
    const formatOptionLabel = (item) => `${item.name} (Destacado)`
    api.get.mockResolvedValueOnce({
      data: [{ id: 1, name: 'Adidas' }],
    })

    render(
      <SearchableAutocompleteInput
        endpoint="/marcas"
        label="Marca"
        formatOptionLabel={formatOptionLabel}
      />
    )

    // 2. ACT
    const input = screen.getByRole('textbox')
    await user.click(input)

    // 3. ASSERT
    expect(await screen.findByText('Adidas (Destacado)')).toBeInTheDocument()
  })
})
