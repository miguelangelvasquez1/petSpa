import { guardarSesion, obtenerSesion } from '../lib/sesion'

const BASE = import.meta.env.VITE_API_URL ?? 'http://localhost:8080/api/v1'

/** Error de la API en formato Problem Details (RFC 9457). Se decide con `codigo`, no con los textos. */
export class ErrorApi extends Error {
  readonly codigo: string
  readonly campos: { campo: string; mensaje: string }[]

  constructor(codigo: string, mensaje: string, campos: { campo: string; mensaje: string }[] = []) {
    super(mensaje)
    this.codigo = codigo
    this.campos = campos
  }
}

export function mensajeDe(error: unknown): string {
  return error instanceof ErrorApi ? error.message : 'Algo salió mal. Intenta de nuevo.'
}

async function pedir(metodo: string, ruta: string, cuerpo?: unknown, keepalive = false): Promise<Response> {
  const token = obtenerSesion()?.token
  const esArchivo = cuerpo instanceof FormData
  const cabeceras: Record<string, string> = {}
  if (token) cabeceras.Authorization = `Bearer ${token}`
  if (cuerpo !== undefined && !esArchivo) cabeceras['Content-Type'] = 'application/json'

  let respuesta: Response
  try {
    respuesta = await fetch(BASE + ruta, {
      method: metodo,
      headers: cabeceras,
      body: cuerpo === undefined ? undefined : esArchivo ? cuerpo : JSON.stringify(cuerpo),
      keepalive,
    })
  } catch {
    throw new ErrorApi('SIN_CONEXION', 'No pudimos conectarnos. Revisa tu internet e intenta de nuevo.')
  }
  if (respuesta.ok) return respuesta

  const problema = await respuesta.json().catch(() => null)
  // El token venció o se anuló: se vuelve a pedir el inicio de sesión, salvo que entretanto ya se haya ingresado de nuevo.
  if (respuesta.status === 401 && token && token === obtenerSesion()?.token && problema?.codigo !== 'CREDENCIALES_INVALIDAS') guardarSesion(null)
  throw new ErrorApi(
    problema?.codigo ?? 'ERROR_INTERNO',
    problema?.detail ?? 'Algo salió mal. Intenta de nuevo en unos minutos.',
    problema?.errores,
  )
}

async function json<T>(respuesta: Promise<Response>): Promise<T> {
  return (await respuesta).json() as Promise<T>
}

function aDataUrl(archivo: Blob): Promise<string> {
  return new Promise((resolver, rechazar) => {
    const lector = new FileReader()
    lector.onload = () => resolver(lector.result as string)
    lector.onerror = () => rechazar(lector.error)
    lector.readAsDataURL(archivo)
  })
}

export const http = {
  get: <T>(ruta: string) => json<T>(pedir('GET', ruta)),
  post: <T>(ruta: string, cuerpo: unknown) => json<T>(pedir('POST', ruta, cuerpo)),
  put: <T>(ruta: string, cuerpo: unknown) => json<T>(pedir('PUT', ruta, cuerpo)),
  patch: <T>(ruta: string, cuerpo: unknown) => json<T>(pedir('PATCH', ruta, cuerpo)),
  /** Para respuestas 204, sin cuerpo. `keepalive`: la petición termina aunque se cierre la página. */
  enviar: async (metodo: 'POST' | 'PUT' | 'DELETE', ruta: string, cuerpo?: unknown, keepalive = false) => {
    await pedir(metodo, ruta, cuerpo, keepalive)
  },
  /** Como data URL, para mostrarla en un <img> sin tener que liberar memoria a mano. */
  imagen: async (ruta: string) => aDataUrl(await (await pedir('GET', ruta)).blob()),
  /** Descarga (por ejemplo, un CSV). */
  archivo: async (ruta: string) => (await pedir('GET', ruta)).blob(),
}
