import React from 'react'
import ReactDOM from 'react-dom/client'
import '@/i18n/i18n'
import App, { pageFor } from '@/app/App'
import '@/index.css'

const rootElement = document.getElementById('root') as HTMLElement
const page = rootElement.dataset.page

const initialPage = page === 'how-it-works' || page === 'privacy' || page === 'credits' || page === '404' ? page : pageFor(window.location.pathname)

ReactDOM.createRoot(rootElement).render(
  <React.StrictMode>
    <App initialPage={initialPage} />
  </React.StrictMode>,
)
