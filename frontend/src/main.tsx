import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.tsx'
import './index.css'

import { prepareStorage } from './services/storage'

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' }).catch(() => {})
}

const root = createRoot(document.getElementById('root')!)
root.render(<p role="status">Се вчитува профилот…</p>)
prepareStorage()
  .then(() =>
    root.render(
      <StrictMode>
        <App />
      </StrictMode>,
    ),
  )
  .catch(() => {
    root.render(
      <p role="alert">
        Профилот не може да се отвори. Провери ја меморијата на прелистувачот и освежи ја
        страницата.
      </p>,
    )
  })
