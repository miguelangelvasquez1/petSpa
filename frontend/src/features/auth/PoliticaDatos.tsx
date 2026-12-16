import type { ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import { Building2, Database, Scale, Target } from 'lucide-react'
import { Marca } from '../../components/Marca'
import { PieLegal } from '../../components/PieLegal'
import { Aviso, IconoCaja, Tarjeta } from '../../components/ui'
import { CORREO_CONTACTO, NOMBRE_NEGOCIO, RESPONSABLE } from '../../config'

// Al cambiar este texto, subir también `petspa.politica-datos.version` en el backend: se guarda con cada autorización.
const VERSION = '0.2'

const completo = Object.values(RESPONSABLE).every(Boolean)
const dato = (valor: string) => valor || <strong>pendiente</strong>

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

export function PoliticaDatos() {
  return (
    <div className="min-h-dvh bg-linear-to-b from-cielo-100 via-cielo-50 to-fondo">
      <main className="mx-auto grid max-w-prose gap-6 px-4 py-8 leading-relaxed text-tinta sm:py-12">
        <header className="grid justify-items-start gap-4">
          <Marca className="size-12 text-secundario-950" />
          <h1 className="font-titulo text-2xl leading-tight font-extrabold text-secundario-950 sm:text-3xl">
            Política de tratamiento de datos personales
          </h1>
        </header>
        {completo ? (
          <p className="text-sm text-tinta-suave">Versión {VERSION}</p>
        ) : (
          <Aviso tono="alerta">
            Versión {VERSION}. Borrador: falta completar los datos del responsable y el canal de atención antes de abrir el servicio al público.
          </Aviso>
        )}
        <Tarjeta relleno={false} className="grid gap-5 p-5 sm:p-8">
          <Seccion titulo="Responsable" icono={Building2}>
            <p>{NOMBRE_NEGOCIO}, peluquería canina.</p>
            <ul className="grid list-disc gap-1 pl-5 marker:text-primario-500">
              <li>Razón social: {dato(RESPONSABLE.razonSocial)}</li>
              <li>NIT: {dato(RESPONSABLE.nit)}</li>
              <li>Dirección: {dato(RESPONSABLE.direccion)}</li>
              <li>Canal de atención: {dato(RESPONSABLE.canalAtencion)}</li>
              <li className="break-all">Correo: <a className="underline underline-offset-2" href={`mailto:${CORREO_CONTACTO}`}>{CORREO_CONTACTO}</a></li>
            </ul>
          </Seccion>
          <Seccion titulo="Qué datos guardamos" icono={Database}>
            <ul className="grid list-disc gap-1 pl-5 marker:text-primario-500">
              <li>Tuyos: nombre, celular, correo y, si la escribes, tu dirección.</li>
              <li>De tu mascota: nombre, raza, tamaño, fecha de nacimiento, fotos, la fecha de desparasitación y las notas que nos dejes.</li>
              <li>Información del servicio que registra el personal para atender a tu mascota con seguridad.</li>
            </ul>
          </Seccion>
          <Seccion titulo="Para qué los usamos" icono={Target}>
            <p>
              Para crear tu cuenta, agendar y prestar el servicio, identificar a tu mascota cuando llega y contactarte sobre
              tus citas. Solo te escribimos por WhatsApp si lo autorizas, y puedes cambiar esa decisión en tu perfil.
            </p>
          </Seccion>
          <Seccion titulo="Tus derechos (Ley 1581 de 2012)" icono={Scale}>
            <p>
              Puedes conocer, actualizar y corregir tus datos, pedir prueba de tu autorización, saber cómo los hemos usado,
              revocar la autorización o pedir que los eliminemos, y presentar quejas ante la Superintendencia de Industria y Comercio.
            </p>
            <p>
              Para ejercerlos, escribe a <span className="break-all">{CORREO_CONTACTO}</span>. Respondemos las consultas en máximo 10 días
              hábiles y los reclamos en máximo 15 días hábiles. A la Superintendencia puedes acudir después de haber hecho la solicitud ante nosotros.
            </p>
          </Seccion>
        </Tarjeta>
        <PieLegal />
      </main>
    </div>
  )
}
