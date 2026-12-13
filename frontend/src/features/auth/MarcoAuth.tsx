import type { ReactNode } from 'react'
import { Tarjeta } from '../../components/ui'

export function MarcoAuth({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center gap-4 p-4">
      <p className="text-center text-2xl font-bold text-primario">🐾 PetSpa</p>
      <Tarjeta>
        <h1 className="mb-4 text-xl font-semibold">{titulo}</h1>
        {children}
      </Tarjeta>
    </main>
  )
}
