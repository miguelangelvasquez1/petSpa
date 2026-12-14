import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { ChevronLeft, ChevronRight, Phone, Plus, Search, ShieldAlert, Users } from 'lucide-react'
import { useState } from 'react'
import { api } from '../../api/endpoints'
import { mensajeDe } from '../../api/http'
import { Boton, BotonEnlace, Campo, Cargando, Chip, Encabezado, EstadoVacio, FalloCarga, TarjetaEnlace } from '../../components/ui'
import { telefonoLegible } from '../../lib/formato'

/** Inicial del nombre en un círculo (decorativa: el nombre va al lado). */
export function Inicial({ nombre, className = 'size-11 text-lg' }: { nombre: string; className?: string }) {
  return (
    <span aria-hidden="true"
      className={`flex shrink-0 items-center justify-center rounded-pildora bg-secundario-100 font-titulo font-bold text-secundario-800 ${className}`}>
      {nombre.trim().charAt(0).toUpperCase()}
    </span>
  )
}

export function ListaClientes() {
  const [texto, setTexto] = useState('')
  const [filtro, setFiltro] = useState({ q: '', pagina: 0 })
  const { data, error, refetch } = useQuery({
    queryKey: ['clientes', 'lista', filtro],
    queryFn: () => api.clientes(filtro.q, filtro.pagina),
    placeholderData: keepPreviousData,
  })
  const irA = (pagina: number) => setFiltro({ ...filtro, pagina })

  return (
    <div className="grid gap-4">
      <Encabezado titulo="Clientes">
        <BotonEnlace to="/clientes/nuevo" icono={Plus}><span className="sr-only">+ </span>Nuevo</BotonEnlace>
      </Encabezado>
      <form
        role="search"
        className="flex items-end gap-2 rounded-tarjeta border border-borde bg-superficie p-3 shadow-suave sm:p-4"
        onSubmit={(e) => {
          e.preventDefault()
          setFiltro({ q: texto.trim(), pagina: 0 })
        }}
      >
        <div className="min-w-0 flex-1">
          <Campo etiqueta="Nombre o celular" type="search" value={texto} onChange={(e) => setTexto(e.target.value)} />
        </div>
        <Boton type="submit" variante="secundario" icono={Search}>Buscar</Boton>
      </form>
      {error ? <FalloCarga mensaje={mensajeDe(error)} reintentar={refetch} /> : !data ? <Cargando /> : (
        <>
          {data.content.length === 0 && <EstadoVacio icono={Users} titulo="No encontramos clientes." />}
          <ul className="grid gap-3 empty:hidden lg:grid-cols-2">
            {data.content.map((c) => (
              <li key={c.id} className="grid">
                <TarjetaEnlace to={`/clientes/${c.id}`} className="flex items-center gap-4">
                  <Inicial nombre={c.nombre} />
                  <span className="grid min-w-0 flex-1 gap-1">
                    <span className="font-titulo text-lg leading-snug font-bold break-words">{c.nombre}</span>
                    <span className="flex items-center gap-1.5 text-sm text-tinta-suave">
                      <Phone aria-hidden="true" className="size-4 shrink-0" />{telefonoLegible(c.telefono)}
                    </span>
                    {c.propietarioComplicado && (
                      <span><Chip tono="alerta"><ShieldAlert aria-hidden="true" className="size-3.5 shrink-0" />Propietario complicado</Chip></span>
                    )}
                  </span>
                  <ChevronRight aria-hidden="true" className="size-5 shrink-0 text-tinta-suave" />
                </TarjetaEnlace>
              </li>
            ))}
          </ul>
          {data.totalElements > data.size && (
            <div className="flex items-center justify-between gap-2">
              <Boton variante="secundario" icono={ChevronLeft} disabled={data.page === 0} onClick={() => irA(data.page - 1)}>Anterior</Boton>
              <span className="text-sm text-tinta-suave">Página {data.page + 1} de {Math.ceil(data.totalElements / data.size)}</span>
              <Boton variante="secundario" disabled={(data.page + 1) * data.size >= data.totalElements} onClick={() => irA(data.page + 1)}>
                Siguiente<ChevronRight aria-hidden="true" className="size-5 shrink-0" />
              </Boton>
            </div>
          )}
        </>
      )}
    </div>
  )
}
