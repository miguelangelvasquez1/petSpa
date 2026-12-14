import { useQuery } from '@tanstack/react-query'
import { PawPrint, Plus } from 'lucide-react'
import { api } from '../../api/endpoints'
import { mensajeDe } from '../../api/http'
import { BotonEnlace, Cargando, Encabezado, EstadoVacio, FalloCarga } from '../../components/ui'
import { ListaMascotas } from './resumen'

export function MisMascotas() {
  const { data, error, refetch } = useQuery({ queryKey: ['mascotas', 'mias'], queryFn: api.misMascotas })
  return (
    <>
      <Encabezado titulo="Mis mascotas">
        <BotonEnlace to="/mascotas/nueva" icono={Plus}>Nueva</BotonEnlace>
      </Encabezado>
      {error ? <FalloCarga mensaje={mensajeDe(error)} reintentar={refetch} />
        : !data ? <Cargando />
          : data.length > 0 ? <ListaMascotas mascotas={data} />
            : (
              <EstadoVacio icono={PawPrint} titulo="Aún no tienes mascotas.">
                Registra la primera para poder agendar sus citas.
              </EstadoVacio>
            )}
    </>
  )
}
