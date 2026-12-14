import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
// Archivo with its width and weight axes, served from this site (latin subsets load only when used)
import '@fontsource-variable/archivo/wdth.css'
import '@/styles/index.css'
import '@/styles/mobile.css'
import App from './App'

console.info('%cWebsite by Shivam Dynamic', 'font-weight:700', '\nAyush Kavathiya and Darsh Bhalodi')

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
)
