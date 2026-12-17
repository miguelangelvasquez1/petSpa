import { CircleHelp, Mail, MapPin, MessagesSquare, Phone, Scale } from 'lucide-react'
import { InstalarApp } from '../../components/InstalarApp'
import { Marca } from '../../components/Marca'
import { PieLegal } from '../../components/PieLegal'
import { DatoFicha, Enlace, Tarjeta, TituloSeccion } from '../../components/ui'
import { CORREO_CONTACTO, NOMBRE_NEGOCIO, RESPONSABLE } from '../../config'
import { useSesion } from '../../lib/sesion'

const PREGUNTAS = [
  {
    pregunta: '¿Qué mascotas atienden?',
    respuesta: 'Por ahora solo perros. No recibimos gatos ni mascotas bravas o que muerdan.',
  },
  {
    pregunta: '¿Cómo sé qué tamaño tiene mi perro?',
    respuesta: 'Por su peso: Mini / Toy, menos de 5 kg; Pequeño, de 5 a 10 kg; Mediano, de 11 a 25 kg; Grande, de 26 a 40 kg; Gigante, más de 40 kg. Al registrarlo te mostramos el tamaño recomendado para su raza y edad. Si al recibirlo el tamaño no coincide, se cobra la tarifa del tamaño real.',
  },
  {
    pregunta: '¿Cómo cambio o cancelo una cita?',
    respuesta: 'Entra a Citas, abre la cita y elige Reprogramar o Cancelar. Si ya pasó el plazo para hacerlo desde la aplicación, contáctanos.',
  },
  {
    pregunta: 'Olvidé mi contraseña',
    respuesta: 'En la pantalla de ingreso usa «¿Olvidaste tu contraseña?» y te enviamos un enlace al correo.',
  },
  {
    pregunta: '¿Por qué la aplicación no me pide la contraseña cada vez?',
    respuesta: 'Tu sesión queda abierta hasta 30 días en ese dispositivo. Si usas uno prestado o compartido, toca Cerrar sesión al terminar.',
  },
  {
    pregunta: '¿Cómo activo o desactivo los avisos por WhatsApp?',
    respuesta: 'En Perfil, marca o desmarca «Acepto recibir avisos por WhatsApp» y guarda.',
  },
  {
    pregunta: '¿Cómo actualizo mis datos o los de mi mascota?',
    respuesta: 'Los tuyos, en Perfil. Los de tu mascota, en Mascotas, abriendo su ficha.',
  },
]

/** Soporte y contacto. Es pública: se llega desde el ingreso, el encabezado, el perfil y la política de datos. */
export function Ayuda() {
  const sesion = useSesion()
  const personal = sesion !== null && sesion.usuario.rol !== 'CLIENTE'
  const { canalAtencion, direccion } = RESPONSABLE
  return (
    <div className="min-h-dvh bg-linear-to-b from-cielo-100 via-cielo-50 to-fondo">
      <main className="mx-auto grid max-w-prose gap-5 px-4 py-8 leading-relaxed text-tinta sm:py-12">
        <header className="grid justify-items-start gap-3">
          <Enlace to="/" className="-ml-2">Volver a la aplicación</Enlace>
          <Marca className="size-12 text-secundario-950" />
          <h1 className="font-titulo text-2xl leading-tight font-extrabold text-secundario-950 sm:text-3xl">Ayuda y contacto</h1>
        </header>

        <Tarjeta relleno={false} className="grid gap-4 p-5 sm:p-8">
          <TituloSeccion icono={MessagesSquare}>Contáctanos</TituloSeccion>
          <p>Soporte de la aplicación, dudas sobre tus citas, sugerencias y reclamos de {NOMBRE_NEGOCIO}.</p>
          <dl className="grid gap-3">
            <DatoFicha icono={Mail} nombre="Correo">
              <a className="text-primario-700 underline underline-offset-2 break-all" href={`mailto:${CORREO_CONTACTO}`}>{CORREO_CONTACTO}</a>
            </DatoFicha>
            {canalAtencion && (
              <DatoFicha icono={Phone} nombre="Teléfono">
                <a className="text-primario-700 underline underline-offset-2" href={`tel:${canalAtencion.replace(/[^+\d]/g, '')}`}>{canalAtencion}</a>
              </DatoFicha>
            )}
            {direccion && <DatoFicha icono={MapPin} nombre="Dirección">{direccion}</DatoFicha>}
          </dl>
        </Tarjeta>

        <InstalarApp />

        {!personal && (
          <Tarjeta relleno={false} className="grid gap-2 p-5 sm:p-8">
            <TituloSeccion icono={CircleHelp}>Preguntas frecuentes</TituloSeccion>
            <div className="divide-y divide-borde">
              {PREGUNTAS.map((p) => (
                <details key={p.pregunta} className="py-1">
                  <summary className="min-h-11 cursor-pointer py-2 font-semibold outline-none focus-visible:outline-2 focus-visible:outline-primario-600">
                    {p.pregunta}
                  </summary>
                  <p className="pb-3 text-sm text-tinta-suave">{p.respuesta}</p>
                </details>
              ))}
            </div>
          </Tarjeta>
        )}

        <Tarjeta relleno={false} className="grid gap-3 p-5 sm:p-8">
          <TituloSeccion icono={Scale}>Tus datos y tus derechos</TituloSeccion>
          <p>
            Para conocer, corregir o eliminar tus datos, o revocar tu autorización, escribe a{' '}
            <span className="break-all">{CORREO_CONTACTO}</span> con tu nombre, tu celular y lo que necesitas.
          </p>
          <Enlace to="/politica-de-datos" className="justify-self-start">Leer la política de tratamiento de datos</Enlace>
          <Enlace to="/terminos" className="justify-self-start">Leer los términos y condiciones del servicio</Enlace>
        </Tarjeta>

        <PieLegal />
      </main>
    </div>
  )
}
