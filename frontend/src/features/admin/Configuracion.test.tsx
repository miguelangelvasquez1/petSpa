import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import { guardarSesion } from '../../lib/sesion'
import { abrir, sesionDe, simularApi } from '../../test/utilidades'

const PARAMETROS = [
  { clave: 'PLAZO_RECOGIDA_MIN', valor: null, tipo: 'ENTERO', editable: true, pendiente: true, descripcion: 'Plazo de recogida' },
  { clave: 'ZONA_HORARIA', valor: 'America/Bogota', tipo: 'TEXTO', editable: false, pendiente: false, descripcion: 'Zona horaria' },
]
const PLANTILLA = {
  tipo: 'SEGUNDO_AVISO', nombreMeta: 'petspa_segundo_aviso', idioma: 'es', texto: '{{1}} te espera en {{2}}.',
  estadoMeta: 'VIGENTE', variables: [{ posicion: 1, nombre: 'MASCOTA', descripcion: 'Nombre de la mascota' },
    { posicion: 2, nombre: 'SEDE', descripcion: 'Sede' }],
}

describe('HU-15: configurar WhatsApp, plantillas y plazos', () => {
  beforeEach(() => guardarSesion(sesionDe('ADMIN')))

  it('muestra el estado del canal y guarda un plazo pendiente', async () => {
    let guardado: unknown
    simularApi({
      'GET /notificaciones/canal': { cuerpo: { canal: 'LOG', conexion: 'CONECTADO', detalle: 'Modo de prueba' } },
      'GET /parametros': { cuerpo: PARAMETROS },
      'GET /plantillas': { cuerpo: [PLANTILLA] },
      'PUT /parametros': (cuerpo) => {
        guardado = cuerpo
        return { cuerpo: [{ ...PARAMETROS[0], valor: '30', pendiente: false }, PARAMETROS[1]] }
      },
    })
    const persona = userEvent.setup()
    abrir('/admin/configuracion')
    expect(await screen.findByText('Conectado')).toBeInTheDocument()
    expect(screen.queryByLabelText('Zona horaria')).not.toBeInTheDocument()
    expect(await screen.findByRole('textbox', { name: 'Texto' })).toHaveValue('{{1}} te espera en {{2}}.')

    await persona.type(screen.getByLabelText('Plazo de recogida'), '30')
    await persona.click(screen.getByRole('button', { name: 'Guardar reglas' }))
    expect(guardado).toEqual({ valores: { PLAZO_RECOGIDA_MIN: '30' } })
    expect(await screen.findByText('Cambios guardados.')).toBeInTheDocument()
  })

  it('al editar el texto de una plantilla avisa que vuelve a borrador', async () => {
    simularApi({
      'GET /notificaciones/canal': { cuerpo: { canal: 'LOG', conexion: 'CONECTADO', detalle: 'Modo de prueba' } },
      'GET /parametros': { cuerpo: PARAMETROS },
      'GET /plantillas': { cuerpo: [PLANTILLA] },
    })
    const persona = userEvent.setup()
    abrir('/admin/configuracion')
    await persona.type(await screen.findByLabelText('Texto'), ' ¡Gracias!')
    expect(screen.getByLabelText('Estado en Meta')).toBeDisabled()
    expect(screen.getByText(/vuelve a borrador/)).toBeInTheDocument()
  })
})
