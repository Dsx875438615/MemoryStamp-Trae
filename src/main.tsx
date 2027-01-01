import React from 'react'
import ReactDOM from 'react-dom/client'
import '@/i18n/i18n'
import App from '@/app/App'
import HowItWorks from '@/pages/HowItWorks'
import Privacy from '@/pages/Privacy'
import '@/index.css'

const rootElement = document.getElementById('root') as HTMLElement
const page = rootElement.dataset.page

const InfoPage = page === 'how-it-works' ? HowItWorks : page === 'privacy' ? Privacy : undefined

ReactDOM.createRoot(rootElement).render(
  <React.StrictMode>
    <App InfoPage={InfoPage} />
  </React.StrictMode>,
)
