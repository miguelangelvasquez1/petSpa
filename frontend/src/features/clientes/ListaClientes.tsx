import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Link } from 'react-router'
import { api } from '../../api/endpoints'
import { mensajeDe } from '../../api/http'
import { Boton, BotonEnlace, Campo, Cargando, Chip, Encabezado, FalloCarga, Tarjeta } from '../../components/ui'
import { telefonoLegible } from '../../lib/formato'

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
    <>
      <Encabezado titulo="Clientes"><BotonEnlace to="/clientes/nuevo">+ Nuevo</BotonEnlace></Encabezado>
      <form
        role="search"
        className="mb-4 flex items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          setFiltro({ q: texto.trim(), pagina: 0 })
        }}
      >
        <div className="flex-1">
          <Campo etiqueta="Nombre o celular" type="search" value={texto} onChange={(e) => setTexto(e.target.value)} />
        </div>
        <Boton type="submit" variante="secundario">Buscar</Boton>
      </form>
      {error ? <FalloCarga mensaje={mensajeDe(error)} reintentar={refetch} /> : !data ? <Cargando /> : (
        <>
          {data.content.length === 0 && <Tarjeta className="py-10 text-center text-slate-600">No encontramos clientes.</Tarjeta>}
          <ul className="grid gap-3">
            {data.content.map((c) => (
              <li key={c.id}>
                <Link to={`/clientes/${c.id}`} className="grid gap-1 rounded-2xl border border-slate-200 bg-white p-4 hover:border-primario">
                  <span className="font-semibold break-words">{c.nombre}</span>
                  <span className="text-sm text-slate-600">{telefonoLegible(c.telefono)}</span>
                  {c.propietarioComplicado && <span><Chip tono="alerta">Propietario complicado</Chip></span>}
                </Link>
              </li>
            ))}
          </ul>
          {data.totalElements > data.size && (
            <div className="mt-4 flex items-center justify-between gap-2">
              <Boton variante="secundario" disabled={data.page === 0} onClick={() => irA(data.page - 1)}>Anterior</Boton>
              <span className="text-sm">Página {data.page + 1} de {Math.ceil(data.totalElements / data.size)}</span>
              <Boton variante="secundario" disabled={(data.page + 1) * data.size >= data.totalElements} onClick={() => irA(data.page + 1)}>Siguiente</Boton>
            </div>
          )}
        </>
      )}
    </>
  )
}
