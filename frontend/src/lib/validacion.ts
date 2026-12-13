import { z } from 'zod'
import { telefonoE164 } from './formato'

const textoObligatorio = (mensaje: string, maximo: number) =>
  z.string().trim().min(1, mensaje).max(maximo, `Máximo ${maximo} caracteres`)

/** Campo de texto opcional: vacío se envía como null. */
const textoOpcional = (maximo: number) =>
  z.string().trim().max(maximo, `Máximo ${maximo} caracteres`).transform((t) => t || null)

const fechaOpcional = z.string().transform((f) => f || null)

const telefono = z.string().transform((texto, ctx) => {
  const normalizado = telefonoE164(texto)
  if (normalizado) return normalizado
  ctx.addIssue({ code: 'custom', message: 'Escribe un celular de 10 dígitos' })
  return z.NEVER
})

export const campos = {
  textoObligatorio,
  textoOpcional,
  fechaOpcional,
  telefono,
  email: z.string().trim().max(160, 'Máximo 160 caracteres').pipe(z.email('Escribe un correo válido')),
  // BCrypt admite 72 bytes; las tildes y la ñ ocupan dos.
  password: z.string().min(8, 'Usa al menos 8 caracteres')
    .refine((p) => new TextEncoder().encode(p).length <= 72, 'Usa una contraseña más corta'),
}
