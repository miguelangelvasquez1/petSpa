import { z } from 'zod'

// Zod compila los esquemas con `new Function`, que la política de seguridad (CSP, en render.yaml) no permite.
// Va aquí porque main.tsx carga este archivo antes que los esquemas.
z.config({ jitless: true })

/** Nombre de la peluquería. Se fija con VITE_NOMBRE_NEGOCIO al construir (en render.yaml o frontend/.env). */
export const NOMBRE_NEGOCIO: string = import.meta.env.VITE_NOMBRE_NEGOCIO?.trim() || 'PetSpa'

/** Correo de soporte, contacto y solicitudes sobre datos personales. */
export const CORREO_CONTACTO = 'agropecuariasanmartindeporres@gmail.com'

/** Datos del responsable para la política de datos. Vacíos = «pendiente» y el borrador sigue visible. */
export const RESPONSABLE = {
  razonSocial: import.meta.env.VITE_RAZON_SOCIAL?.trim() ?? '',
  nit: import.meta.env.VITE_NIT?.trim() ?? '',
  direccion: import.meta.env.VITE_DIRECCION?.trim() ?? '',
  canalAtencion: import.meta.env.VITE_CANAL_ATENCION?.trim() ?? '',
}

document.title = NOMBRE_NEGOCIO
