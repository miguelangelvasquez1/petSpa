import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach, vi } from 'vitest'
import { guardarSesion } from '../lib/sesion'

afterEach(() => {
  cleanup()
  guardarSesion(null)
  vi.unstubAllGlobals()
})
