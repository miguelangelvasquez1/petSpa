import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import App from './App'

// Prueba de humo del esqueleto: verifica que el pipeline de pruebas del frontend funciona.
describe('App', () => {
  it('muestra el nombre del sistema', () => {
    render(<App />)
    expect(screen.getByRole('heading', { name: /petspa/i })).toBeInTheDocument()
  })
})
