import { lazy, Suspense } from 'react'
import { Route, Routes } from 'react-router'
import { Configuracion } from './features/admin/Configuracion'
import { FormularioSede } from './features/admin/FormularioSede'
import { FormularioServicio } from './features/admin/FormularioServicio'
import { ListaServicios } from './features/admin/ListaServicios'
import { Reportes } from './features/admin/Reportes'
import { Sedes } from './features/admin/Sedes'
import { AgendaDia } from './features/agenda/AgendaDia'
import { FichaRecepcion } from './features/agenda/FichaRecepcion'
import { Ayuda } from './features/ayuda/Ayuda'
import { Terminos } from './features/ayuda/Terminos'
import { Ingresar } from './features/auth/Ingresar'
import { PoliticaDatos } from './features/auth/PoliticaDatos'
import { Recuperar } from './features/auth/Recuperar'
import { Registro } from './features/auth/Registro'
import { Restablecer } from './features/auth/Restablecer'
import { Agendar } from './features/citas/Agendar'
import { DetalleCita } from './features/citas/DetalleCita'
import { MisCitas } from './features/citas/MisCitas'
import { Reprogramar } from './features/citas/Reprogramar'
import { FichaCliente } from './features/clientes/FichaCliente'
import { ClienteNuevo, EditarCliente } from './features/clientes/FormularioCliente'
import { Inicio } from './features/clientes/Inicio'
import { ListaClientes } from './features/clientes/ListaClientes'
import { MiPerfil } from './features/clientes/MiPerfil'
import { FichaMascota } from './features/mascotas/FichaMascota'
import { EditarMascota, MascotaNueva } from './features/mascotas/FormularioMascota'
import { MisMascotas } from './features/mascotas/MisMascotas'
import { Estructura } from './routes/Estructura'
import { IrAlInicio, Protegida, SoloSinSesion } from './routes/proteccion'

// Página de muestra de componentes (V-14): solo en desarrollo. En producción import.meta.env.DEV es false,
// Vite elimina esta rama y Muestra.tsx no entra al bundle.
const Muestra = import.meta.env.DEV
  ? lazy(() => import('./routes/Muestra').then((m) => ({ default: m.Muestra })))
  : null

export default function App() {
  return (
    <Routes>
      <Route element={<SoloSinSesion />}>
        <Route path="/ingresar" element={<Ingresar />} />
        <Route path="/registro" element={<Registro />} />
        <Route path="/recuperar" element={<Recuperar />} />
      </Route>
      <Route path="/restablecer" element={<Restablecer />} />
      <Route path="/ayuda" element={<Ayuda />} />
      <Route path="/terminos" element={<Terminos />} />
      <Route path="/politica-de-datos" element={<PoliticaDatos />} />

      <Route element={<Protegida roles={['CLIENTE', 'GROOMER', 'ADMIN']} />}>
        <Route element={<Estructura />}>
          <Route path="/mascotas/nueva" element={<MascotaNueva />} />
          <Route path="/mascotas/:id" element={<FichaMascota />} />
          <Route path="/mascotas/:id/editar" element={<EditarMascota />} />
          <Route path="/citas/:id" element={<DetalleCita />} />
          <Route path="/citas/:id/reprogramar" element={<Reprogramar />} />
          <Route element={<Protegida roles={['CLIENTE']} />}>
            <Route path="/inicio" element={<Inicio />} />
            <Route path="/mascotas" element={<MisMascotas />} />
            <Route path="/perfil" element={<MiPerfil />} />
            <Route path="/citas" element={<MisCitas />} />
            <Route path="/agendar" element={<Agendar />} />
          </Route>
          <Route element={<Protegida roles={['GROOMER', 'ADMIN']} />}>
            <Route path="/agenda" element={<AgendaDia />} />
            <Route path="/agenda/citas/:id" element={<FichaRecepcion />} />
            <Route path="/clientes" element={<ListaClientes />} />
            <Route path="/clientes/nuevo" element={<ClienteNuevo />} />
            <Route path="/clientes/:id" element={<FichaCliente />} />
            <Route path="/clientes/:id/editar" element={<EditarCliente />} />
            <Route path="/clientes/:id/agendar" element={<Agendar />} />
          </Route>
          <Route element={<Protegida roles={['ADMIN']} />}>
            <Route path="/admin/servicios" element={<ListaServicios />} />
            <Route path="/admin/servicios/:id" element={<FormularioServicio />} />
            <Route path="/admin/sedes" element={<Sedes />} />
            <Route path="/admin/sedes/:id" element={<FormularioSede />} />
            <Route path="/admin/configuracion" element={<Configuracion />} />
            <Route path="/admin/reportes" element={<Reportes />} />
          </Route>
        </Route>
      </Route>
      {import.meta.env.DEV && Muestra && (
        <Route path="/muestra" element={<Suspense fallback={null}><Muestra /></Suspense>} />
      )}
      <Route path="*" element={<IrAlInicio />} />
    </Routes>
  )
}
