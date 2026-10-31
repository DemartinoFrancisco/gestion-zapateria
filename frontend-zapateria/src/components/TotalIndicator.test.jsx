import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import TotalIndicator from './TotalIndicator'

/**
 * la tarea de este componente es:
 * Mostrar el contador de registros en las tablas.
 * - Sin filtros: "Total: 10 zapatos"
 * - Con filtros: "Total: 2 zapatos (filtrados de 10)"
 * - Maneja singular ("1 categoría") y plural ("5 categorías").
 * - Maneja concordancia de género ("filtradas" para femenino, "filtrados" para masculino).
 */
describe('TotalIndicator component', () => {

  it('renderiza correctamente el caso plural por defecto con 0 registros', () => {
    // 1. ARRANGE
    // No hay registros (total = 0) y no se pasan props(asi se le llama a los argumentos en el front) personalizadas
    render(<TotalIndicator total={0} />)

    // 2. ACT
    // En este test no hay interacción del usuario, solo evaluamos el renderizado inicial

    // 3. ASSERT
    // Comprobamos que en el DOM se lea "Total: 0 registros"
    expect(screen.getByText(/Total:/i)).toBeInTheDocument()
    expect(screen.getByText('0')).toBeInTheDocument()
    expect(screen.getByText(/registros/i)).toBeInTheDocument()
  })

  it('renderiza la forma singular cuando total es 1', () => {
    // 1. ARRANGE
    // Llega 1 solo registro y configuramos las palabras "categoría" / "categorías"
    render(
      <TotalIndicator
        total={1}
        singular="categoría"
        plural="categorías"
      />
    )

    // 2. ACT
    // Componente estático, no requiere acción

    // 3. ASSERT
    // Debe usar la palabra en singular ("categoría") y no en plural
    expect(screen.getByText('1')).toBeInTheDocument()
    expect(screen.getByText(/categoría/i)).toBeInTheDocument()
  })

  it('renderiza la forma plural cuando total es mayor a 1', () => {
    // 1. ARRANGE
    // Configuramos 5 registros
    render(
      <TotalIndicator
        total={5}
        singular="categoría"
        plural="categorías"
      />
    )

    // 2. ACT
    // Componente estático

    // 3. ASSERT
    // Debe usar la palabra en plural ("categorías")
    expect(screen.getByText('5')).toBeInTheDocument()
    expect(screen.getByText(/categorías/i)).toBeInTheDocument()
  })

  it('muestra el sufijo filtrado femenino cuando hasFilters es true y gender="f"', () => {
    // 1. ARRANGE
    // Filtro activo en categorías (femenino): 1 visible de 4 totales
    render(
      <TotalIndicator
        total={1}
        totalGlobal={4}
        hasFilters={true}
        singular="categoría"
        plural="categorías"
        gender="f"
      />
    )

    // 2. ACT
    // Componente estático

    // 3. ASSERT
    // Debe decir "(filtradas de 4)" con concordancia femenina
    expect(screen.getByText('(filtradas de 4)')).toBeInTheDocument()
  })

  it('muestra el sufijo filtrado masculino cuando hasFilters es true y gender="m"', () => {
    // 1. ARRANGE
    // Filtro activo en modelos (masculino): 2 visibles de 10 totales
    render(
      <TotalIndicator
        total={2}
        totalGlobal={10}
        hasFilters={true}
        singular="modelo"
        plural="modelos"
        gender="m"
      />
    )

    // 2. ACT
    // Componente estático

    // 3. ASSERT
    // Debe decir "(filtrados de 10)" con concordancia masculina
    expect(screen.getByText('(filtrados de 10)')).toBeInTheDocument()
  })

  it('no muestra el sufijo de filtro si hasFilters es false aunque haya totalGlobal', () => {
    // 1. ARRANGE
    // Hay totalGlobal pero NO hay filtros activos (hasFilters = false)
    render(
      <TotalIndicator
        total={10}
        totalGlobal={10}
        hasFilters={false}
        singular="zapato"
        plural="zapatos"
      />
    )

    // 2. ACT
    // Componente estático

    // 3. ASSERT
    // Verificamos que NO aparezca la palabra "filtrado"
    expect(screen.queryByText(/filtrado/i)).not.toBeInTheDocument()
  })
})
