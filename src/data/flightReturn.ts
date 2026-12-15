/**
 * A flight search opens on another site. When you come back to the app afterwards, it offers to paste the
 * booking confirmation so the flight times update. Kept per tab, so a reload on return still knows.
 */

const KEY = 'trip-planner:flight-search'
/** After this long, coming back isn't about that search any more */
const STALE = 6 * 60 * 60 * 1000

export function markFlightSearch() {
  try {
    sessionStorage.setItem(KEY, String(Date.now()))
  } catch {
    /* no prompt on return */
  }
}

/** Was a flight search opened from here (and not answered yet)? Reading it clears it */
export function takeFlightSearch() {
  try {
    const at = Number(sessionStorage.getItem(KEY))
    sessionStorage.removeItem(KEY)
    return at > 0 && Date.now() - at < STALE
  } catch {
    return false
  }
}

export function flightSearchPending() {
  try {
    return sessionStorage.getItem(KEY) !== null
  } catch {
    return false
  }
}
