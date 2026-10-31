import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'

// Limpia el DOM simulado tras cada test para evitar contaminación entre pruebas
afterEach(() => {
  cleanup()
})

