import type { ReactNode } from 'react'
import { useState } from 'react'
import {
  ArrowLeft, Cake, CalendarDays, CalendarPlus, Inbox, MapPin, PawPrint, Ruler, Save, Scissors, Search, Trash2, TriangleAlert,
} from 'lucide-react'
import type { EstadoCita as Estado } from '../api/tipos'
import { Marca } from '../components/Marca'
import { NOMBRE_NEGOCIO } from '../config'
import {
  Aviso, Boton, BotonEnlace, Campo, CampoLargo, Cargando, Casilla, Chip, Dato, DatoFicha, Encabezado, Enlace, EstadoCita,
  EstadoVacio, FalloCarga, IconoCaja, Inicial, Opcion, Pasos, Pestanas, Seleccion, Tabla, Tarjeta, TarjetaEnlace, TituloSeccion,
} from '../components/ui'

/*
 * Página de muestra de componentes (V-14 del plan visual, docs/plan-visual.md). Solo existe en desarrollo:
 * App.tsx la monta con import.meta.env.DEV y carga perezosa, así no entra al bundle de producción.
 * Sirve para revisar de un vistazo los tokens de index.css y todos los componentes de ui.tsx con sus variantes.
 */

// Todos los estados de cita: el `satisfies` obliga a actualizar esta lista si cambia el tipo de src/api/tipos.ts.
const ESTADOS = Object.keys({
  CONFIRMADA: 1, RECIBIDA: 1, EN_ATENCION: 1, LISTA_PARA_RECOGER: 1, ENTREGADA: 1, CANCELADA: 1, NO_ASISTIO: 1,
} satisfies Record<Estado, 1>) as Estado[]

// Tailwind 4 solo genera las clases escritas literalmente en el código: por eso cada muestra está escrita completa.
const ESCALAS: { nombre: string; tonos: [string, string][] }[] = [
  {
    nombre: 'primario',
    tonos: [['50', 'bg-primario-50'], ['100', 'bg-primario-100'], ['200', 'bg-primario-200'], ['300', 'bg-primario-300'],
      ['400', 'bg-primario-400'], ['500', 'bg-primario-500'], ['600', 'bg-primario-600'], ['700', 'bg-primario-700'],
      ['800', 'bg-primario-800'], ['900', 'bg-primario-900'], ['950', 'bg-primario-950']],
  },
  {
    nombre: 'secundario',
    tonos: [['50', 'bg-secundario-50'], ['100', 'bg-secundario-100'], ['200', 'bg-secundario-200'], ['300', 'bg-secundario-300'],
      ['400', 'bg-secundario-400'], ['500', 'bg-secundario-500'], ['600', 'bg-secundario-600'], ['700', 'bg-secundario-700'],
      ['800', 'bg-secundario-800'], ['900', 'bg-secundario-900'], ['950', 'bg-secundario-950']],
  },
  {
    nombre: 'tierra',
    tonos: [['50', 'bg-tierra-50'], ['100', 'bg-tierra-100'], ['200', 'bg-tierra-200'], ['300', 'bg-tierra-300'],
      ['400', 'bg-tierra-400'], ['500', 'bg-tierra-500'], ['600', 'bg-tierra-600'], ['700', 'bg-tierra-700'],
      ['800', 'bg-tierra-800'], ['900', 'bg-tierra-900'], ['950', 'bg-tierra-950']],
  },
  {
    nombre: 'cielo',
    tonos: [['50', 'bg-cielo-50'], ['100', 'bg-cielo-100'], ['200', 'bg-cielo-200'], ['300', 'bg-cielo-300'],
      ['400', 'bg-cielo-400'], ['500', 'bg-cielo-500'], ['600', 'bg-cielo-600'], ['700', 'bg-cielo-700'],
      ['800', 'bg-cielo-800'], ['900', 'bg-cielo-900'], ['950', 'bg-cielo-950']],
  },
  {
    nombre: 'exito',
    tonos: [['50', 'bg-exito-50'], ['100', 'bg-exito-100'], ['200', 'bg-exito-200'], ['300', 'bg-exito-300'],
      ['400', 'bg-exito-400'], ['500', 'bg-exito-500'], ['600', 'bg-exito-600'], ['700', 'bg-exito-700'],
      ['800', 'bg-exito-800'], ['900', 'bg-exito-900'], ['950', 'bg-exito-950']],
  },
  {
    nombre: 'alerta',
    tonos: [['50', 'bg-alerta-50'], ['100', 'bg-alerta-100'], ['200', 'bg-alerta-200'], ['300', 'bg-alerta-300'],
      ['400', 'bg-alerta-400'], ['500', 'bg-alerta-500'], ['600', 'bg-alerta-600'], ['700', 'bg-alerta-700'],
      ['800', 'bg-alerta-800'], ['900', 'bg-alerta-900'], ['950', 'bg-alerta-950']],
  },
  {
    nombre: 'error',
    tonos: [['50', 'bg-error-50'], ['100', 'bg-error-100'], ['200', 'bg-error-200'], ['300', 'bg-error-300'],
      ['400', 'bg-error-400'], ['500', 'bg-error-500'], ['600', 'bg-error-600'], ['700', 'bg-error-700'],
      ['800', 'bg-error-800'], ['900', 'bg-error-900'], ['950', 'bg-error-950']],
  },
  {
    nombre: 'info',
    tonos: [['50', 'bg-info-50'], ['100', 'bg-info-100'], ['200', 'bg-info-200'], ['300', 'bg-info-300'],
      ['400', 'bg-info-400'], ['500', 'bg-info-500'], ['600', 'bg-info-600'], ['700', 'bg-info-700'],
      ['800', 'bg-info-800'], ['900', 'bg-info-900'], ['950', 'bg-info-950']],
  },
]

const NEUTROS: [string, string][] = [
  ['fondo', 'bg-fondo'], ['superficie', 'bg-superficie'], ['borde', 'bg-borde'], ['tinta', 'bg-tinta'], ['tinta-suave', 'bg-tinta-suave'],
]

function Seccion({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section aria-label={titulo} className="grid gap-4 border-t border-borde pt-6">
      <h2 className="font-titulo text-lg font-bold text-tinta">{titulo}</h2>
      {children}
    </section>
  )
}

function MuestraColor({ nombre, clase }: { nombre: string; clase: string }) {
  return (
    <div className="grid gap-1 text-center text-xs text-tinta-suave">
      <span className={`h-10 rounded-control border border-borde ${clase}`} />
      {nombre}
    </div>
  )
}

const FILAS = [
  { cliente: 'Ana Gómez', mascota: 'Luna', servicio: 'Baño y corte', hora: '9:00', estado: 'CONFIRMADA' },
  { cliente: 'Carlos Ruiz', mascota: 'Toby', servicio: 'Baño', hora: '10:30', estado: 'EN_ATENCION' },
  { cliente: 'Marta Díaz', mascota: 'Kira', servicio: 'Corte de uñas', hora: '11:00', estado: 'LISTA_PARA_RECOGER' },
] satisfies { cliente: string; mascota: string; servicio: string; hora: string; estado: Estado }[]

export function Muestra() {
  const [dia, setDia] = useState<'hoy' | 'manana'>('hoy')
  const [sede, setSede] = useState('norte')
  const [casilla, setCasilla] = useState(true)

  return (
    <main className="mx-auto grid max-w-5xl gap-8 px-4 py-6 md:px-8">
      <Encabezado titulo="Muestra de componentes" volver="/">
        <Chip tono="marca">Solo desarrollo</Chip>
      </Encabezado>
      <p className="text-sm text-tinta-suave">
        Componentes de <code>src/components/ui.tsx</code> y tokens de <code>src/index.css</code>. Esta página no se publica en producción.
      </p>

      <Seccion titulo="Marca">
        <div className="flex flex-wrap items-center gap-6">
          <span className="flex items-center gap-2 font-titulo text-xl font-bold text-secundario-950">
            <Marca /> {NOMBRE_NEGOCIO}
          </span>
          <Marca className="size-12 text-secundario-950" />
          <Marca className="size-16 text-secundario-700" />
        </div>
      </Seccion>

      <Seccion titulo="Colores">
        {ESCALAS.map((e) => (
          <div key={e.nombre} className="grid gap-2">
            <h3 className="text-sm font-semibold text-tinta">{e.nombre}</h3>
            <div className="grid grid-cols-6 gap-2 sm:grid-cols-11">
              {e.tonos.map(([tono, clase]) => <MuestraColor key={tono} nombre={tono} clase={clase} />)}
            </div>
          </div>
        ))}
        <div className="grid gap-2">
          <h3 className="text-sm font-semibold text-tinta">Superficies y texto</h3>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
            {NEUTROS.map(([nombre, clase]) => <MuestraColor key={nombre} nombre={nombre} clase={clase} />)}
          </div>
        </div>
      </Seccion>

      <Seccion titulo="Tipografía">
        <div className="grid gap-3">
          <h1 className="text-3xl font-bold text-tinta">Título h1 en Nunito</h1>
          <h2 className="text-2xl font-bold text-tinta">Título h2 en Nunito</h2>
          <h3 className="text-xl font-bold text-tinta">Título h3 en Nunito</h3>
          <p className="text-base text-tinta">Texto normal en Inter: la cita de Luna es el martes a las 9:00 en la sede Norte.</p>
          <p className="text-sm text-tinta-suave">Texto secundario en Inter (tinta-suave), para ayudas y metadatos.</p>
          <p className="text-sm"><span className="font-medium text-primario-700 underline">Texto de enlace en primario-700</span></p>
        </div>
      </Seccion>

      <Seccion titulo="Botones">
        <div className="flex flex-wrap gap-3">
          <Boton>Primario</Boton>
          <Boton variante="secundario">Secundario</Boton>
          <Boton variante="peligro">Peligro</Boton>
          <Boton variante="fantasma">Fantasma</Boton>
        </div>
        <div className="flex flex-wrap gap-3">
          <Boton icono={Save}>Guardar</Boton>
          <Boton variante="secundario" icono={CalendarPlus}>Agendar</Boton>
          <Boton variante="peligro" icono={Trash2}>Eliminar</Boton>
          <Boton variante="fantasma" icono={Inbox}>Ver todo</Boton>
        </div>
        <div className="flex flex-wrap gap-3">
          <Boton cargando icono={Save}>Guardando</Boton>
          <Boton variante="secundario" cargando>Cargando secundario</Boton>
          <Boton disabled>Deshabilitado</Boton>
          <Boton variante="secundario" disabled>Secundario deshabilitado</Boton>
        </div>
        <div className="flex flex-wrap gap-3">
          <BotonEnlace to="/muestra" icono={CalendarPlus}>Botón enlace</BotonEnlace>
          <BotonEnlace to="/muestra" variante="secundario">Enlace secundario</BotonEnlace>
        </div>
      </Seccion>

      <Seccion titulo="Campos">
        <div className="grid max-w-md gap-4">
          <Campo etiqueta="Nombre" placeholder="Ej.: Luna" />
          <Campo etiqueta="Correo" type="email" ayuda="Te enviaremos los recordatorios a este correo." />
          <Campo etiqueta="Teléfono" defaultValue="300 12" error="El teléfono debe tener 10 dígitos." />
          <Campo etiqueta="Documento" requerido />
          <Campo etiqueta="Campo deshabilitado" defaultValue="No editable" disabled />
          <Campo etiqueta="Búsqueda con ícono" type="search" icono={Search} placeholder="Nombre o código" />
          <Campo etiqueta="Archivo" type="file" />
          <Seleccion etiqueta="Sede" requerido value={sede} onChange={(e) => setSede(e.target.value)}>
            <option value="norte">Sede Norte</option>
            <option value="sur">Sede Sur</option>
          </Seleccion>
          <Seleccion etiqueta="Tamaño" error="Elige un tamaño." defaultValue="">
            <option value="">Selecciona…</option>
            <option value="PEQUENA">Pequeña</option>
          </Seleccion>
          <CampoLargo etiqueta="Indicaciones" ayuda="Opcional: algo que el groomer deba saber." />
          <CampoLargo etiqueta="Observaciones" error="Máximo 500 caracteres." />
          <Casilla checked={casilla} onChange={(e) => setCasilla(e.target.checked)}>Acepto la política de datos</Casilla>
          <Casilla disabled>Casilla deshabilitada</Casilla>
        </div>
      </Seccion>

      <Seccion titulo="Avisos">
        <div className="grid gap-3">
          <Aviso tono="info">Información: tu cita quedó en la sede Norte.</Aviso>
          <Aviso tono="exito">Éxito: cambios guardados.</Aviso>
          <Aviso tono="alerta">Alerta: el carnet de vacunación vence pronto.</Aviso>
          <Aviso tono="error">Error: no se pudo guardar.</Aviso>
          <Aviso tono="neutro">Neutro: no hay novedades.</Aviso>
        </div>
      </Seccion>

      <Seccion titulo="Chips y estados de cita">
        <div className="flex flex-wrap gap-2">
          <Chip tono="info">info</Chip>
          <Chip tono="exito">exito</Chip>
          <Chip tono="alerta">alerta</Chip>
          <Chip tono="error">error</Chip>
          <Chip tono="neutro">neutro</Chip>
          <Chip tono="marca">marca</Chip>
        </div>
        <div className="flex flex-wrap gap-2">
          {ESTADOS.map((e) => <EstadoCita key={e} estado={e} />)}
        </div>
      </Seccion>

      <Seccion titulo="Tarjetas">
        <div className="grid gap-4 md:grid-cols-2">
          <Tarjeta>
            <p className="font-semibold text-tinta">Tarjeta</p>
            <p className="text-sm text-tinta-suave">Contenido estático con borde y sombra suave.</p>
          </Tarjeta>
          <TarjetaEnlace to="/muestra">
            <p className="font-semibold">Tarjeta enlace</p>
            <p className="text-sm text-tinta-suave">Pasa el cursor o usa Tab para ver el hover y el foco.</p>
          </TarjetaEnlace>
          <Tarjeta tono="marca">
            <p className="font-semibold text-tinta">tono="marca"</p>
            <p className="text-sm text-tinta-suave">Formulario destacado.</p>
          </Tarjeta>
          <Tarjeta tono="error">
            <p className="font-semibold text-tinta">tono="error"</p>
            <p className="text-sm text-tinta-suave">Alerta interna activa o confirmación peligrosa.</p>
          </Tarjeta>
          <TarjetaEnlace to="/muestra" tono="apagada">
            <p className="font-semibold">tono="apagada"</p>
            <p className="text-sm text-tinta-suave">Inactiva o pasada, sin sombra.</p>
          </TarjetaEnlace>
          <Tarjeta elevada relleno={false} className="p-6 sm:p-8">
            <p className="font-semibold text-tinta">elevada, relleno=false</p>
            <p className="text-sm text-tinta-suave">La pantalla pone su propio relleno.</p>
          </Tarjeta>
        </div>
      </Seccion>

      <Seccion titulo="Títulos, datos e íconos">
        <div className="grid gap-4 md:grid-cols-2">
          <Tarjeta className="grid gap-3">
            <TituloSeccion icono={Scissors}>Título de sección</TituloSeccion>
            <TituloSeccion icono={Scissors} como="h3" pequeno>Título pequeño</TituloSeccion>
            <TituloSeccion icono={TriangleAlert} como="h3" alerta>Título de alerta</TituloSeccion>
            <div className="flex flex-wrap gap-2">
              <IconoCaja icono={PawPrint} />
              <IconoCaja icono={PawPrint} tono="secundario" />
              <IconoCaja icono={PawPrint} tono="cielo" />
              <IconoCaja icono={PawPrint} tono="exito" />
              <IconoCaja icono={PawPrint} tono="alerta" />
              <IconoCaja icono={PawPrint} tono="error" />
              <IconoCaja icono={PawPrint} tono="neutro" />
              <IconoCaja icono={PawPrint} tamano="xs" />
              <IconoCaja icono={PawPrint} tamano="lg" />
            </div>
            <div className="flex items-center gap-3">
              <Inicial nombre="Laura" />
              <Inicial nombre="Laura" grande />
            </div>
          </Tarjeta>
          <Tarjeta className="grid gap-3">
            <dl className="grid gap-3">
              <DatoFicha icono={Ruler} nombre="Raza y tamaño">Criollo · Mediana</DatoFicha>
              <DatoFicha icono={Cake} nombre="Edad" claseValor="text-tinta-suave">Sin dato</DatoFicha>
            </dl>
            <dl className="divide-y divide-borde">
              <Dato icono={CalendarDays} titulo="Fecha">martes, 15 de diciembre · 9:30 a. m.</Dato>
              <Dato icono={MapPin} titulo="Sede">Sede Norte</Dato>
            </dl>
            <p className="flex flex-wrap gap-2">
              <Enlace to="/muestra">Enlace secundario</Enlace>
              <Enlace to="/muestra" icono={ArrowLeft}>Con ícono</Enlace>
            </p>
          </Tarjeta>
        </div>
      </Seccion>

      <Seccion titulo="Encabezado">
        <Tarjeta>
          <Encabezado titulo="Ficha de Luna" volver="/muestra">
            <Boton variante="secundario">Editar</Boton>
          </Encabezado>
        </Tarjeta>
      </Seccion>

      <Seccion titulo="Estados de carga">
        <div className="grid gap-4 md:grid-cols-3">
          <EstadoVacio icono={Inbox} titulo="Sin citas" accion={<Boton icono={CalendarPlus}>Agendar</Boton>}>
            Aún no tienes citas agendadas.
          </EstadoVacio>
          <Tarjeta><Cargando /></Tarjeta>
          <Tarjeta><FalloCarga mensaje="No se pudo cargar la agenda." reintentar={() => {}} /></Tarjeta>
        </div>
      </Seccion>

      <Seccion titulo="Opciones">
        <div className="flex flex-wrap gap-2">
          <Opcion seleccionada={false}>8:00</Opcion>
          <Opcion seleccionada>9:00</Opcion>
          <Opcion seleccionada={false}>10:00</Opcion>
          <Opcion seleccionada={false} disabled>11:00</Opcion>
        </div>
      </Seccion>

      <Seccion titulo="Pestañas">
        <Pestanas etiqueta="Día" valor={dia} onCambio={setDia}
          opciones={[{ valor: 'hoy', texto: 'Hoy', cantidad: 3 }, { valor: 'manana', texto: 'Mañana', cantidad: 5 }]} />
        <p className="text-sm text-tinta-suave">Vista elegida: {dia === 'hoy' ? 'Hoy' : 'Mañana'}</p>
      </Seccion>

      <Seccion titulo="Tabla">
        <Tabla titulo="Citas de ejemplo">
          <thead>
            <tr><th>Hora</th><th>Cliente</th><th>Mascota</th><th>Servicio</th><th>Estado</th></tr>
          </thead>
          <tbody>
            {FILAS.map((f) => (
              <tr key={f.hora}>
                <td className="tabular-nums">{f.hora}</td><td>{f.cliente}</td><td>{f.mascota}</td><td>{f.servicio}</td>
                <td><EstadoCita estado={f.estado} /></td>
              </tr>
            ))}
          </tbody>
        </Tabla>
      </Seccion>

      <Seccion titulo="Pasos">
        <Pasos actual={2} total={5} titulos={['Mascota', 'Servicio', 'Sede', 'Día y hora', 'Confirmar']} />
        <Pasos actual={5} total={5} />
      </Seccion>
    </main>
  )
}
