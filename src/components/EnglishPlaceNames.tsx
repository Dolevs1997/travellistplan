import { useEffect } from 'react'
import { restaurant } from '../data/eat'
import { detailsToExplore } from '../data/placeFull'
import { isEn } from '../i18n'
import { useTrip } from '../state/TripStore'

const HEBREW = /[֐-׿]/

/**
 * In English, places that came from Google while the app was in Hebrew get their English name, description
 * and address from Google once (in the background; answers are cached). Renders nothing.
 */
export default function EnglishPlaceNames() {
  const { state, dispatch } = useTrip()

  useEffect(() => {
    if (!isEn) return
    let live = true
    const todo = state.trips.flatMap((t) => t.days.flatMap((d) => d.stops)).filter((s) => s.info?.source === 'google' && s.info.ref && (HEBREW.test(s.name) || HEBREW.test(s.info.description ?? '') || HEBREW.test(s.area)))
    void (async () => {
      for (const s of todo) {
        if (!live) return
        try {
          const p = detailsToExplore(await restaurant(s.info!.ref))
          if (!live) return
          if (p.name) dispatch({ type: 'renameStop', stopId: s.id, from: s.name, name: p.name, area: p.address, description: p.summary ?? p.typeLabel ?? '' })
        } catch {
          // Keep the Hebrew name if Google can't be reached
        }
      }
    })()
    return () => {
      live = false
    }
    // Once per load, over the trips as they were loaded
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return null
}
