import { useQuery } from '@tanstack/react-query'
import { ImageOff } from 'lucide-react'
import { api, type TipoImagen } from '../../api/endpoints'

/** Las imágenes son privadas: se piden con el token y se muestran desde memoria, sin URL pública. */
export function ImagenMascota({ id, tipo, alt, className }: { id: number; tipo: TipoImagen; alt: string; className: string }) {
  const { data, isError } = useQuery({
    queryKey: ['mascotas', id, 'imagen', tipo],
    queryFn: () => api.verImagen(id, tipo),
    staleTime: Infinity,
  })
  if (isError) {
    return (
      <p className="flex items-center gap-2 text-sm text-tinta-suave">
        <ImageOff aria-hidden="true" className="size-4 shrink-0" />No pudimos cargar la imagen.
      </p>
    )
  }
  return data ? <img src={data} alt={alt} className={className} /> : <div className={`animate-pulse bg-borde ${className}`} />
}
