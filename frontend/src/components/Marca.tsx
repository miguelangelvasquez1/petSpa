/**
 * Marca pequeña de PetSpa: huella blanca con un corazón magenta sobre una insignia morada,
 * inspirada en el logo del negocio (docs/logo.png). Es decorativa (aria-hidden): acompáñala
 * siempre con el texto «PetSpa». El tamaño se da con className (por defecto size-8).
 * El color de la insignia sale de currentColor (text-secundario-950 por defecto).
 * La misma figura, con hex, está en public/favicon.svg.
 */
export function Marca({ className = 'size-8 text-secundario-950' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" focusable="false" className={className}>
      <rect width="32" height="32" rx="9" fill="currentColor" />
      <g className="fill-white">
        <ellipse cx="8.6" cy="14.2" rx="2.5" ry="3.1" transform="rotate(-20 8.6 14.2)" />
        <ellipse cx="13" cy="9.2" rx="2.6" ry="3.3" transform="rotate(-8 13 9.2)" />
        <ellipse cx="19" cy="9.2" rx="2.6" ry="3.3" transform="rotate(8 19 9.2)" />
        <ellipse cx="23.4" cy="14.2" rx="2.5" ry="3.1" transform="rotate(20 23.4 14.2)" />
        <path d="M16 15.2c-3.4 0-7.4 4.8-7.4 8 0 2.3 1.9 3.4 3.8 3.4 1.5 0 2.4-.8 3.6-.8s2.1.8 3.6.8c1.9 0 3.8-1.1 3.8-3.4 0-3.2-4-8-7.4-8z" />
      </g>
      <path
        className="fill-primario-500"
        d="M16 24.4c-.3 0-3-1.8-3-3.5 0-.9.7-1.6 1.5-1.6.7 0 1.2.4 1.5.9.3-.5.8-.9 1.5-.9.8 0 1.5.7 1.5 1.6 0 1.7-2.7 3.5-3 3.5z"
      />
    </svg>
  )
}
