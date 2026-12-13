import { useQuery } from '@tanstack/react-query'
import { api } from '../../api/endpoints'
import { mensajeDe } from '../../api/http'
import { BotonEnlace, Cargando, Encabezado, FalloCarga, Tarjeta } from '../../components/ui'
import { ListaMascotas } from './resumen'

export function MisMascotas() {
  const { data, error, refetch } = useQuery({ queryKey: ['mascotas', 'mias'], queryFn: api.misMascotas })
  return (
    <>
      <Encabezado titulo="Mis mascotas">
        <BotonEnlace to="/mascotas/nueva">+ Nueva</BotonEnlace>
      </Encabezado>
      {error ? <FalloCarga mensaje={mensajeDe(error)} reintentar={refetch} />
        : !data ? <Cargando />
          : data.length > 0 ? <ListaMascotas mascotas={data} />
            : <Tarjeta className="py-10 text-center text-slate-600">Aún no tienes mascotas. Registra la primera para poder agendar sus citas.</Tarjeta>}
    </>
  )
}
