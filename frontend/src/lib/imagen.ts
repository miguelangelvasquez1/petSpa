/** Debe coincidir con spring.servlet.multipart.max-file-size del backend. */
export const MAXIMO_SUBIDA_BYTES = 5 * 1024 * 1024

/** Lado mayor máximo, en píxeles: suficiente para ver bien la foto de la mascota. */
const LADO_MAXIMO = 1600
const CALIDAD = 0.8

/**
 * Reduce una imagen antes de subirla para ahorrar espacio en Storage (plan gratis de 1 GB).
 * Siempre usa la copia redibujada, aunque no pese menos: así se pierden los metadatos, que en un celular pueden incluir
 * la ubicación de la casa. Devuelve el original solo si el navegador no lo puede procesar.
 */
export async function comprimirImagen(archivo: File): Promise<File> {
  try {
    const bitmap = await createImageBitmap(archivo, { imageOrientation: 'from-image' })
    const escala = Math.min(1, LADO_MAXIMO / Math.max(bitmap.width, bitmap.height))
    const lienzo = document.createElement('canvas')
    lienzo.width = Math.round(bitmap.width * escala)
    lienzo.height = Math.round(bitmap.height * escala)
    const contexto = lienzo.getContext('2d')
    if (!contexto) return archivo
    // Fondo blanco: un PNG con transparencia saldría negro al pasarlo a JPEG.
    contexto.fillStyle = '#fff'
    contexto.fillRect(0, 0, lienzo.width, lienzo.height)
    contexto.drawImage(bitmap, 0, 0, lienzo.width, lienzo.height)
    bitmap.close()
    const blob = await new Promise<Blob | null>((resolver) => lienzo.toBlob(resolver, 'image/jpeg', CALIDAD))
    if (!blob) return archivo
    return new File([blob], archivo.name.replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' })
  } catch {
    return archivo
  }
}
