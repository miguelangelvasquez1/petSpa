import { useQuery } from '@tanstack/react-query'
import { api, type TipoImagen } from '../../api/endpoints'

/** Las imágenes son privadas: se piden con el token y se muestran desde memoria, sin URL pública. */
export function ImagenMascota({ id, tipo, alt, className }: { id: number; tipo: TipoImagen; alt: string; className: string }) {
  const { data, isError } = useQuery({
    queryKey: ['mascotas', id, 'imagen', tipo],
    queryFn: () => api.verImagen(id, tipo),
    staleTime: Infinity,
  })
  if (isError) return <p className="text-sm text-slate-600">No pudimos cargar la imagen.</p>
  return data ? <img src={data} alt={alt} className={className} /> : <div className={`animate-pulse bg-slate-200 ${className}`} />
}
