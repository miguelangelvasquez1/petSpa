import '@fontsource-variable/inter'
import '@fontsource-variable/nunito'
import { QueryClientProvider } from '@tanstack/react-query'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import './config'
import './lib/instalacion'
import './index.css'
import App from './App.tsx'
import { SinConexion } from './components/SinConexion'
import { VersionNueva } from './components/VersionNueva'
import { queryClient } from './lib/consultas'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <SinConexion />
        <App />
        <VersionNueva />
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
)
