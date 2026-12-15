import { useEffect, useState } from 'react'
import { ClipboardPaste, X } from 'lucide-react'
import { flightSearchPending, takeFlightSearch } from '../data/flightReturn'
import { navigate, useRoute } from '../router'
import { useTrip } from '../state/TripStore'
import { PASTE_ID } from './PasteFlights'
import { T } from '../i18n'

/**
 * Back from searching flights on another site: offers to paste the booking confirmation,
 * in the new-trip wizard (its flights step) or on the flight editor of a trip.
 */
export default function FlightSearchReturn() {
  const route = useRoute()
  const { state } = useTrip()
  const [show, setShow] = useState(false)

  useEffect(() => {
    // Coming back to this tab or window, or this tab reloaded on the way back (phones often do)
    const check = () => {
      if (document.visibilityState === 'visible' && flightSearchPending()) setShow(takeFlightSearch())
    }
    const onVisible = () => window.setTimeout(check, 300)
    if (document.visibilityState === 'visible') check()
    document.addEventListener('visibilitychange', onVisible)
    // On a computer the search opens in a window beside the app, so the app never hides: closing that window focuses it
    window.addEventListener('focus', onVisible)
    return () => {
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('focus', onVisible)
    }
  }, [])

  const inWizard = route.startsWith('/new')
  const canEdit = state.hasActiveTrip && !!state.trip.brief && state.trip.days.length > 0
  if (!show || (!inWizard && !canEdit)) return null

  const go = () => {
    setShow(false)
    if (inWizard) {
      const box = document.getElementById(PASTE_ID)
      box?.scrollIntoView({ block: 'center' })
      box?.focus()
    } else navigate('/flights')
  }

  return (
    <div
      role="dialog"
      aria-labelledby="back-from-flights"
      className="fixed inset-x-3 bottom-[calc(96px+env(safe-area-inset-bottom))] z-40 mx-auto flex max-w-[536px] flex-col gap-2.5 rounded-[20px] bg-text p-3.5 text-bg shadow-[0_12px_32px_rgba(21,24,29,0.28)]"
    >
      <div className="flex items-start gap-2.5">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-[11px] bg-white/12" aria-hidden="true">
          <ClipboardPaste size={18} />
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <b id="back-from-flights" className="text-[15px]">
            {T.EditFlights.k26}
          </b>
          <span className="text-[13px] leading-snug opacity-80">{T.EditFlights.k27}</span>
        </span>
        <button type="button" aria-label={T.BookingList.k43} onClick={() => setShow(false)} className="-me-1 -mt-1 flex size-9 shrink-0 items-center justify-center rounded-full">
          <X size={16} aria-hidden="true" />
        </button>
      </div>
      <div className="flex gap-2">
        <button type="button" onClick={go} className="h-11 flex-1 rounded-xl bg-accent text-sm font-semibold text-on-accent">
          {T.EditFlights.k28}
        </button>
        <button type="button" onClick={() => setShow(false)} className="h-11 rounded-xl px-4 text-sm font-semibold">
          {T.EditFlights.k29}
        </button>
      </div>
    </div>
  )
}
