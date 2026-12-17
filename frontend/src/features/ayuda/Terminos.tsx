import type { ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import { CalendarClock, Dog, FileText, HeartPulse, Ruler, ShieldCheck, Timer } from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { api } from '../../api/endpoints'
import { Marca } from '../../components/Marca'
import { PieLegal } from '../../components/PieLegal'
import { Enlace, IconoCaja, Tabla, Tarjeta } from '../../components/ui'
import { CORREO_CONTACTO, NOMBRE_NEGOCIO } from '../../config'
import { TAMANOS } from '../../lib/formato'

// Al cambiar las reglas, subir la versión y anotar la fecha.
const VERSION = '0.1 · 16 de diciembre de 2026'

function Seccion({ titulo, icono, children }: { titulo: string; icono: LucideIcon; children: ReactNode }) {
  return (
    <section className="grid gap-2 border-t border-borde pt-5 first:border-t-0 first:pt-0">
      <h2 className="flex items-center gap-2 font-titulo text-lg font-bold text-secundario-950">
        <IconoCaja icono={icono} />
        {titulo}
      </h2>
      {children}
    </section>
  )
}

const Lista = ({ children }: { children: ReactNode }) => (
  <ul className="grid list-disc gap-1.5 pl-5 marker:text-primario-500">{children}</ul>
)

/**
 * Términos y condiciones del servicio. Los plazos salen de los parámetros vigentes (GET /condiciones, pública),
 * así que cambian solos cuando el ADMIN los edita en Configuración.
 */
export function Terminos() {
  const { data: c } = useQuery({ queryKey: ['condiciones'], queryFn: api.condiciones })
  const valor = (n: number | null | undefined, unidad: string, pendiente: string) =>
    n == null ? pendiente : <strong>{n} {unidad}</strong>
  return (
    <div className="min-h-dvh bg-linear-to-b from-cielo-100 via-cielo-50 to-fondo">
      <main className="mx-auto grid max-w-prose gap-6 px-4 py-8 leading-relaxed text-tinta sm:py-12">
        <header className="grid justify-items-start gap-3">
          <Enlace to="/" className="-ml-2">Volver a la aplicación</Enlace>
          <Marca className="size-12 text-secundario-950" />
          <h1 className="font-titulo text-2xl leading-tight font-extrabold text-secundario-950 sm:text-3xl">Términos y condiciones del servicio</h1>
          <p className="text-sm text-tinta-suave">Versión {VERSION}</p>
        </header>
        <Tarjeta relleno={false} className="grid gap-5 p-5 sm:p-8">
          <Seccion titulo="El servicio" icono={FileText}>
            <p>
              {NOMBRE_NEGOCIO} presta servicios de peluquería canina con cita previa. Al crear tu cuenta, registrar una mascota o
              agendar una cita aceptas estas condiciones.
            </p>
          </Seccion>

          <Seccion titulo="Mascotas que atendemos" icono={Dog}>
            <Lista>
              <li>Por ahora solo atendemos <strong>perros</strong>. No recibimos gatos.</li>
              <li>No recibimos mascotas bravas o que muerdan. Si al recibirla o durante el servicio muestra una agresividad que ponga en riesgo
                al personal o a ella misma, podemos no recibirla o detener el servicio, y te contactaremos para que la recojas.</li>
              <li>Cuéntanos en la ficha de tu mascota su temperamento, alergias y cuidados especiales.</li>
            </Lista>
          </Seccion>

          <Seccion titulo="Tamaño y precio" icono={Ruler}>
            <p>El precio y la duración de cada servicio dependen del tamaño de la mascota, que se define por su peso:</p>
            <Tabla>
              <thead><tr><th scope="col">Tamaño</th><th scope="col">Peso</th></tr></thead>
              <tbody>{TAMANOS.map((t) => <tr key={t.valor}><td>{t.texto}</td><td>{t.peso}</td></tr>)}</tbody>
            </Tabla>
            <Lista>
              <li>Debes registrar el tamaño real de tu mascota y actualizarlo si cambia, por ejemplo cuando un cachorro crece.</li>
              <li>Al recibirla, el personal verifica el tamaño y puede pesarla.</li>
              <li><strong>Si el tamaño no coincide con el registrado, se corrige en su ficha y se cobra la tarifa vigente del tamaño real</strong>,
                aunque la cita se haya agendado con otro precio.</li>
              <li>Si el tamaño real necesita más tiempo y la franja no alcanza, podemos ofrecerte reprogramar la cita.</li>
              <li>Los precios vigentes son los que muestra la aplicación al agendar.</li>
            </Lista>
          </Seccion>

          <Seccion titulo="Citas, llegada y cancelación" icono={CalendarClock}>
            <Lista>
              <li>Llega a la hora de la cita. La tolerancia de llegada es de {valor(c?.toleranciaLlegadaMin, 'minutos', 'la que indique el negocio')}.
                Si llegas después, podemos recibirla si aún hay espacio o reprogramar la cita.</li>
              <li>Puedes reprogramar o cancelar desde la aplicación hasta {valor(c?.anticipacionCancelarH, 'horas', 'el plazo que indique el negocio')}{' '}
                antes de la cita. Después de ese plazo, contáctanos. Si te avisamos que vamos con retraso, ese plazo no aplica para esa cita.</li>
              <li>Si no llegas y no cancelaste, la cita queda registrada como inasistencia.</li>
            </Lista>
          </Seccion>

          <Seccion titulo="Recogida" icono={Timer}>
            <Lista>
              <li>Te avisamos cuando tu mascota esté lista. La hora de recogida que ves al agendar es aproximada.</li>
              <li>Recógela dentro de los {valor(c?.plazoRecogidaMin, 'minutos', 'del plazo que indique el negocio')} siguientes al aviso.
                Si no puedes llegar a tiempo, avísanos.</li>
              <li>Solo entregamos la mascota al titular de la cuenta o a quien autorice.</li>
            </Lista>
          </Seccion>

          <Seccion titulo="Salud y bienestar" icono={HeartPulse}>
            <Lista>
              <li>Si encontramos pulgas, garrapatas, heridas o nudos severos en el pelo, te contactaremos antes de continuar y te diremos
                si el servicio cambia.</li>
              <li>Infórmanos de enfermedades, cirugías recientes o condiciones de edad avanzada. No respondemos por condiciones previas que
                no nos hayas informado.</li>
              <li>Si notamos algo que requiere atención veterinaria, detendremos el servicio y te avisaremos.</li>
            </Lista>
          </Seccion>

          <Seccion titulo="Tus datos y contacto" icono={ShieldCheck}>
            <p>
              Tratamos tus datos según la <Enlace to="/politica-de-datos" className="px-0">política de tratamiento de datos</Enlace>.
              Para dudas, sugerencias o reclamos escribe a <a className="font-semibold text-primario-700 underline underline-offset-2 break-all"
                href={`mailto:${CORREO_CONTACTO}`}>{CORREO_CONTACTO}</a>.
            </p>
            <p className="text-sm text-tinta-suave">Podemos actualizar estas condiciones; la versión vigente es la que se publica en esta página.</p>
          </Seccion>
        </Tarjeta>
        <PieLegal />
      </main>
    </div>
  )
}
