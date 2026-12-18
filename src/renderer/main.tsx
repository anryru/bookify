import './electron.d.ts'
import '@fontsource/crimson-text/latin-400.css'
import '@fontsource/crimson-text/latin-600.css'
import '@fontsource/crimson-text/latin-700.css'
import '@fontsource/crimson-text/latin-400-italic.css'
import '@fontsource/medievalsharp/latin-400.css'
import '@fontsource/unifrakturmaguntia/latin-400.css'
import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import { MiniPlayerWindow } from './components/MiniPlayer/MiniPlayerWindow'

const isMiniPlayer = new URLSearchParams(window.location.search).get('mini') === '1'

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    {isMiniPlayer ? <MiniPlayerWindow /> : <App />}
  </React.StrictMode>
)
