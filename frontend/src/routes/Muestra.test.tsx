import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import { Muestra } from './Muestra'

describe('Muestra (página de componentes, solo desarrollo)', () => {
  it('se renderiza con todas las secciones y los estados de cita', () => {
    render(<MemoryRouter><Muestra /></MemoryRouter>)
    expect(screen.getByRole('heading', { level: 1, name: 'Muestra de componentes' })).toBeInTheDocument()
    for (const seccion of ['Colores', 'Tipografía', 'Botones', 'Campos', 'Avisos', 'Tabla', 'Pasos']) {
      expect(screen.getByRole('region', { name: seccion })).toBeInTheDocument()
    }
    expect(screen.getAllByText('Lista para recoger').length).toBeGreaterThan(0)
    expect(screen.getByText('No asistió')).toBeInTheDocument()
  })

  it('las pestañas cambian con estado local', () => {
    render(<MemoryRouter><Muestra /></MemoryRouter>)
    fireEvent.click(screen.getByRole('button', { name: /Mañana/, pressed: false }))
    expect(screen.getByText('Vista elegida: Mañana')).toBeInTheDocument()
  })
})
