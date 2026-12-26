import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import './index.css'
import App from './App.tsx'
import { AppServices } from './services/AppServices'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter><AppServices><App /></AppServices></BrowserRouter>
  </StrictMode>,
)
