import { QueryClient } from '@tanstack/react-query'
import { ErrorApi } from '../api/http'
import { alCambiarSesion } from './sesion'

export function crearQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        // Solo vale la pena reintentar los fallos de red; un 404 o un 403 no cambian al repetir.
        retry: (intentos, error) => error instanceof ErrorApi && error.codigo === 'SIN_CONEXION' && intentos < 2,
      },
    },
  })
}

export const queryClient = crearQueryClient()

// Al entrar o salir se descarta la caché, para que nadie vea datos de la cuenta anterior.
alCambiarSesion(() => queryClient.clear())
