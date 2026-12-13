import type { ReactNode } from 'react'
import { Aviso } from '../../components/ui'

// Al cambiar este texto, subir también `petspa.politica-datos.version` en el backend: se guarda con cada autorización.
const VERSION = '0.1'

function Seccion({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section className="grid gap-2">
      <h2 className="text-lg font-semibold">{titulo}</h2>
      {children}
    </section>
  )
}

export function PoliticaDatos() {
  return (
    <main className="mx-auto grid max-w-2xl gap-6 p-4 py-8">
      <h1 className="text-2xl font-semibold">Política de tratamiento de datos personales</h1>
      <Aviso tono="alerta">
        Versión {VERSION}. Borrador: falta completar los datos del responsable y el canal de atención antes de abrir el servicio al público.
      </Aviso>
      <Seccion titulo="Responsable">
        <p>PetSpa, peluquería canina. Razón social, NIT, dirección y canal de atención: <strong>pendiente</strong>.</p>
      </Seccion>
      <Seccion titulo="Qué datos guardamos">
        <ul className="list-disc pl-5">
          <li>Tuyos: nombre, celular, correo y, si la escribes, tu dirección.</li>
          <li>De tu mascota: nombre, raza, tamaño, fecha de nacimiento, fotos, fechas del carnet y las notas que nos dejes.</li>
          <li>Información del servicio que registra el personal para atender a tu mascota con seguridad.</li>
        </ul>
      </Seccion>
      <Seccion titulo="Para qué los usamos">
        <p>
          Para crear tu cuenta, agendar y prestar el servicio, identificar a tu mascota cuando llega y contactarte sobre
          tus citas. Solo te escribimos por WhatsApp si lo autorizas, y puedes cambiar esa decisión en tu perfil.
        </p>
      </Seccion>
      <Seccion titulo="Tus derechos (Ley 1581 de 2012)">
        <p>
          Puedes conocer, actualizar y corregir tus datos, pedir prueba de tu autorización, saber cómo los hemos usado,
          revocar la autorización o pedir que los eliminemos, y presentar quejas ante la Superintendencia de Industria y Comercio.
        </p>
      </Seccion>
    </main>
  )
}
