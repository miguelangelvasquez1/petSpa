import { screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { hoy } from '../../lib/formato'
import { guardarSesion } from '../../lib/sesion'
import { abrir, sesionDe, simularApi } from '../../test/utilidades'

const TOTALES = { citas: 3, atendidas: 1, enCurso: 1, canceladas: 1, noAsistio: 0, ingresosEstimados: 1000, ingresosPorRealizar: 1000 }

describe('HU-11: reporte de citas e ingresos', () => {
  beforeEach(() => guardarSesion(sesionDe('ADMIN')))

  it('muestra los totales del mes, por estado y por trabajador', async () => {
    const fin = hoy()
    const inicio = `${fin.slice(0, 7)}-01`
    simularApi({
      'GET /sedes?incluirInactivas=true': { cuerpo: [] },
      [`GET /reportes/citas?desde=${inicio}&hasta=${fin}`]: {
        cuerpo: {
          desde: inicio, hasta: fin, sedeId: null, totales: TOTALES,
          porEstado: [{ estado: 'ENTREGADA', citas: 1, valor: 1000 }, { estado: 'CANCELADA', citas: 1, valor: 1000 }],
          porSede: [{ id: 1, nombre: 'Sede Centro', totales: TOTALES }],
          porTrabajador: [{ id: 3, nombre: 'Ana', totales: { ...TOTALES, citas: 1, canceladas: 0, enCurso: 0, ingresosPorRealizar: 0 } }],
        },
      },
    })
    abrir('/admin/reportes')
    const totales = await screen.findByLabelText('Totales del periodo')
    expect(within(totales).getByText('Atendidas').nextSibling).toHaveTextContent('1')
    const trabajadores = screen.getByRole('table', { name: 'Por trabajador' })
    expect(within(trabajadores).getByRole('rowheader', { name: 'Ana' })).toBeInTheDocument()
    expect(screen.getByRole('table', { name: 'Por estado' })).toHaveTextContent('Cancelada')
    expect(screen.getByRole('button', { name: 'Descargar CSV' })).toBeEnabled()
  })
})
