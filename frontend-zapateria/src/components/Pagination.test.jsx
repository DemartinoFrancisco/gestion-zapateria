import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import Pagination from './Pagination'

/**
 * la tarea de este componente es:
 * Controlar la barra inferior de paginación en todas las tablas:
 * - Botones "Anterior" y "Siguiente" para navegar entre páginas.
 * - Deshabilita "Anterior" en la pág 1 y "Siguiente" en la última pág.
 * - Selector desplegable (select) para cambiar cuántos registros mostrar por página.
 * - Estado bloqueado cuando la tabla está cargando datos (disabled=true).
 */
describe('Pagination component', () => {

  it('renderiza correctamente el estado inicial por defecto con 1 página', () => {
    // 1. ARRANGE
    // Configuramos el componente con 1 sola página
    render(<Pagination currentPage={1} totalPages={1} />)

    // 2. ACT
    // Componente estático, no requiere acción

    // 3. ASSERT
    // Comprobamos textos iniciales, selector en 10 y ambos botones deshabilitados
    expect(screen.getByText(/registros por página/i)).toBeInTheDocument()
    expect(screen.getByText((content) => content.startsWith('Página'))).toHaveTextContent('Página 1 de 1')
    expect(screen.getByRole('button', { name: /anterior/i })).toBeDisabled()
    expect(screen.getByRole('button', { name: /siguiente/i })).toBeDisabled()
    expect(screen.getByRole('combobox')).toHaveValue('10')
  })

  it('habilita botón Siguiente y deshabilita Anterior cuando se está en la primera página de varias', () => {
    // 1. ARRANGE
    // Hay 5 páginas y estamos en la primera
    render(<Pagination currentPage={1} totalPages={5} />)

    // 2. ACT
    // Componente estático

    // 3. ASSERT
    // Anterior debe estar bloqueado y Siguiente habilitado
    expect(screen.getByRole('button', { name: /anterior/i })).toBeDisabled()
    expect(screen.getByRole('button', { name: /siguiente/i })).toBeEnabled()
  })

  it('llama a onPageChange con la página siguiente al presionar Siguiente', async () => {
    // 1. ARRANGE
    // Preparamos el usuario y la función espía mock
    const user = userEvent.setup()
    const handlePageChange = vi.fn()

    render(
      <Pagination
        currentPage={1}
        totalPages={5}
        onPageChange={handlePageChange}
      />
    )

    // 2. ACT
    // El usuario hace click en el botón Siguiente
    await user.click(screen.getByRole('button', { name: /siguiente/i }))

    // 3. ASSERT
    // Comprobamos que se pidió avanzar a la página 2
    expect(handlePageChange).toHaveBeenCalledTimes(1)
    expect(handlePageChange).toHaveBeenCalledWith(2)
  })

  it('habilita ambos botones en una página intermedia y permite retroceder', async () => {
    // 1. ARRANGE
    // Estamos en la página 3 de 5
    const user = userEvent.setup()
    const handlePageChange = vi.fn()

    render(
      <Pagination
        currentPage={3}
        totalPages={5}
        onPageChange={handlePageChange}
      />
    )

    const prevButton = screen.getByRole('button', { name: /anterior/i })
    const nextButton = screen.getByRole('button', { name: /siguiente/i })

    expect(prevButton).toBeEnabled()
    expect(nextButton).toBeEnabled()

    // 2. ACT
    // El usuario hace click en el botón Anterior
    await user.click(prevButton)

    // 3. ASSERT
    // Comprobamos que se pidió retroceder a la página 2
    expect(handlePageChange).toHaveBeenCalledTimes(1)
    expect(handlePageChange).toHaveBeenCalledWith(2)
  })

  it('deshabilita botón Siguiente cuando se llega a la última página', () => {
    // 1. ARRANGE
    // Estamos en la página 5 de 5
    render(<Pagination currentPage={5} totalPages={5} />)

    // 2. ACT
    // Componente estático

    // 3. ASSERT
    // Anterior debe estar habilitado y Siguiente bloqueado
    expect(screen.getByRole('button', { name: /anterior/i })).toBeEnabled()
    expect(screen.getByRole('button', { name: /siguiente/i })).toBeDisabled()
  })

  it('llama a onLimitChange al seleccionar un nuevo valor en el selector de límite', async () => {
    // 1. ARRANGE
    // Preparamos la función espía para el cambio de límite
    const user = userEvent.setup()
    const handleLimitChange = vi.fn()

    render(
      <Pagination
        currentPage={1}
        totalPages={5}
        itemsPerPage={10}
        onLimitChange={handleLimitChange}
      />
    )

    // 2. ACT
    // El usuario elige "20" en el desplegable
    const select = screen.getByRole('combobox')
    await user.selectOptions(select, '20')

    // 3. ASSERT
    // Comprobamos que se avisó el cambio al número 20
    expect(handleLimitChange).toHaveBeenCalledTimes(1)
    expect(handleLimitChange).toHaveBeenCalledWith(20)
  })

  it('deshabilita todos los controles y bloquea llamadas cuando disabled={true}', async () => {
    // 1. ARRANGE
    // El componente está bloqueado por carga
    const user = userEvent.setup()
    const handlePageChange = vi.fn()
    const handleLimitChange = vi.fn()

    render(
      <Pagination
        currentPage={2}
        totalPages={5}
        disabled={true}
        onPageChange={handlePageChange}
        onLimitChange={handleLimitChange}
      />
    )

    const prevButton = screen.getByRole('button', { name: /anterior/i })
    const nextButton = screen.getByRole('button', { name: /siguiente/i })
    const select = screen.getByRole('combobox')

    expect(prevButton).toBeDisabled()
    expect(nextButton).toBeDisabled()
    expect(select).toBeDisabled()

    // 2. ACT
    // El usuario intenta hacer click en los botones bloqueados
    await user.click(prevButton)
    await user.click(nextButton)

    // 3. ASSERT
    // No se debe disparar ninguna acción
    expect(handlePageChange).not.toHaveBeenCalled()
  })

  it('renderiza opciones de límite personalizadas si se pasan por props', () => {
    // 1. ARRANGE
    // Pasamos una lista de opciones personalizadas por props
    render(
      <Pagination
        currentPage={1}
        totalPages={1}
        limitOptions={[5, 15, 30]}
        itemsPerPage={5}
      />
    )

    // 2. ACT
    // Componente estático

    // 3. ASSERT
    // Comprobamos que el select tenga exactamente esas 3 opciones
    const options = screen.getAllByRole('option')
    expect(options).toHaveLength(3)
    expect(options.map((opt) => opt.textContent)).toEqual(['5', '15', '30'])
  })
})
