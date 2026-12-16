import { CircleHelp, FileText, ShieldCheck } from 'lucide-react'
import { useLocation } from 'react-router'
import { NOMBRE_NEGOCIO } from '../config'
import { Enlace } from './ui'

const ANIO = new Date().getFullYear()

const ENLACES = [
  { a: '/ayuda', icono: CircleHelp, texto: 'Ayuda y contacto' },
  { a: '/terminos', icono: FileText, texto: 'Términos' },
  { a: '/politica-de-datos', icono: ShieldCheck, texto: 'Política de datos' },
]

/** Enlaces de ayuda, términos y privacidad (sin el de la página actual) y la línea de derechos. Va al final de las pantallas sin sesión. */
export function PieLegal() {
  const { pathname } = useLocation()
  return (
    <footer className="grid justify-items-center gap-1 text-center text-sm">
      <nav aria-label="Ayuda y documentos legales" className="flex flex-wrap justify-center gap-x-3">
        {ENLACES.filter((e) => e.a !== pathname).map((e) => <Enlace key={e.a} to={e.a} icono={e.icono}>{e.texto}</Enlace>)}
      </nav>
      <p className="text-xs text-tinta-suave">© {ANIO} {NOMBRE_NEGOCIO}. Todos los derechos reservados.</p>
    </footer>
  )
}
