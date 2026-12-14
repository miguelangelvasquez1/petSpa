import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { api } from '../../api/endpoints'
import { mensajeDe } from '../../api/http'
import { Aviso, Boton, CampoLargo } from '../../components/ui'

/** HU-18: observación del personal sobre la mascota, opcionalmente de una cita atendida. El cliente nunca la ve. */
export function NuevaObservacion({ mascotaId, citaId }: { mascotaId: number; citaId?: number }) {
  const consultas = useQueryClient()
  const [texto, setTexto] = useState('')
  const guardar = useMutation({
    mutationFn: () => api.observar(mascotaId, texto.trim(), citaId),
    onSuccess: async () => {
      setTexto('')
      await consultas.invalidateQueries({ queryKey: ['historial', mascotaId] })
    },
  })
  return (
    <form className="grid gap-2" onSubmit={(e) => { e.preventDefault(); guardar.mutate() }}>
      <CampoLargo etiqueta="Nueva observación" maxLength={1000} value={texto} onChange={(e) => setTexto(e.target.value)}
        ayuda="Solo la ve el personal." />
      {guardar.isError && <Aviso tono="error">{mensajeDe(guardar.error)}</Aviso>}
      {guardar.isSuccess && <Aviso tono="exito">Observación guardada.</Aviso>}
      <Boton type="submit" className="justify-self-start" disabled={!texto.trim() || guardar.isPending}>Guardar observación</Boton>
    </form>
  )
}
