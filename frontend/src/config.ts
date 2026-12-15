/** Nombre de la peluquería. Se fija con VITE_NOMBRE_NEGOCIO al construir (en render.yaml o frontend/.env). */
export const NOMBRE_NEGOCIO: string = import.meta.env.VITE_NOMBRE_NEGOCIO?.trim() || 'PetSpa'

document.title = NOMBRE_NEGOCIO
