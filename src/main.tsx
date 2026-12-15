import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import 'maplibre-gl/dist/maplibre-gl.css'
import './index.css'
import App from './App.tsx'
import EnglishPlaceNames from './components/EnglishPlaceNames.tsx'
import FlightSearchReturn from './components/FlightSearchReturn.tsx'
import { TripProvider } from './state/TripStore.tsx'
import { APP_TITLE, DIR, LANG } from './i18n'
import { openOutsideLinksOverApp } from './standaloneLinks'

document.documentElement.lang = LANG
document.documentElement.dir = DIR
document.title = APP_TITLE
openOutsideLinksOverApp()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <TripProvider>
      <EnglishPlaceNames />
      <App />
      <FlightSearchReturn />
    </TripProvider>
  </StrictMode>,
)
