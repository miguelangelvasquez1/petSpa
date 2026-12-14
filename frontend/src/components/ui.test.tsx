import { fireEvent, render, screen } from '@testing-library/react'
import { Save } from 'lucide-react'
import { useState } from 'react'
import { describe, expect, it } from 'vitest'
import { Boton, Cargando, EstadoCita, EstadoVacio, Opcion, Pasos, Pestanas, Tabla } from './ui'

describe('componentes de ui', () => {
  it('Boton cargando conserva el nombre y se deshabilita', () => {
    render(<Boton icono={Save} cargando>Guardar</Boton>)
    const boton = screen.getByRole('button', { name: 'Guardar' })
    expect(boton).toBeDisabled()
    expect(boton).toHaveAttribute('aria-busy', 'true')
  })

  it('Cargando se anuncia como estado', () => {
    render(<Cargando />)
    expect(screen.getByRole('status')).toHaveTextContent('Cargando…')
  })

  it('EstadoCita muestra el texto del estado', () => {
    render(<EstadoCita estado="LISTA_PARA_RECOGER" />)
    expect(screen.getByText('Lista para recoger')).toBeInTheDocument()
  })

  it('EstadoVacio muestra título, texto y acción', () => {
    render(<EstadoVacio titulo="Sin citas" accion={<Boton>Agendar</Boton>}>Aún no tienes citas.</EstadoVacio>)
    expect(screen.getByText('Sin citas')).toBeInTheDocument()
    expect(screen.getByText('Aún no tienes citas.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Agendar' })).toBeInTheDocument()
  })

  it('Opcion expone aria-pressed', () => {
    render(<><Opcion seleccionada>10:00</Opcion><Opcion seleccionada={false}>11:00</Opcion></>)
    expect(screen.getByRole('button', { name: '10:00', pressed: true })).toHaveAttribute('type', 'button')
    expect(screen.getByRole('button', { name: '11:00', pressed: false })).toBeInTheDocument()
  })

  it('Pestanas cambia la opción activa', () => {
    function Prueba() {
      const [v, setV] = useState<'hoy' | 'manana'>('hoy')
      return <Pestanas etiqueta="Día" valor={v} onCambio={setV}
        opciones={[{ valor: 'hoy', texto: 'Hoy' }, { valor: 'manana', texto: 'Mañana' }]} />
    }
    render(<Prueba />)
    expect(screen.getByRole('group', { name: 'Día' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Mañana' }))
    expect(screen.getByRole('button', { name: 'Mañana', pressed: true })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Hoy', pressed: false })).toBeInTheDocument()
  })

  it('Tabla usa el título como nombre accesible', () => {
    render(<Tabla titulo="Por sede"><tbody><tr><td>Centro</td></tr></tbody></Tabla>)
    expect(screen.getByRole('table', { name: 'Por sede' })).toBeInTheDocument()
  })

  it('Pasos muestra el paso actual', () => {
    render(<Pasos actual={2} total={5} titulos={['Mascota', 'Servicios', 'Sede', 'Hora', 'Confirmar']} />)
    expect(screen.getByText('Paso 2 de 5')).toBeInTheDocument()
    expect(screen.getByText('Servicios')).toBeInTheDocument()
  })
})
