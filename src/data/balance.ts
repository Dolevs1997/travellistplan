import { distanceKm, estimateTransit, fromMin, toMin, tripLegs } from './helpers'
import { flightPlan, hiddenFlightDay, stayOf } from './flightPlan'
import type { Day, Stop, Transit, Trip } from './types'

/** A place moved from a busy day to a quieter one in the same city */
export interface BalanceMove {
  stop: Stop
  fromDay: number
  toDay: number
  /** The place it now sits next to (null: near where you sleep) and how far */
  near: { name: string; transit: Transit } | null
}

export interface BalancePlan {
  moves: BalanceMove[]
  /** Each day that takes part, with its number of places before and after */
  rows: { dayId: string; dayNumber: number; before: number; after: number; last: boolean }[]
  /** The new stops of each day that changed */
  changed: { dayId: string; stops: Stop[] }[]
}

const LATEST_END = 21 * 60 + 30
const FIRST_START = 10 * 60
const round5 = (m: number) => Math.ceil(m / 5) * 5

/** A booked ticket, a meal or part of a planned visit keeps its day */
const movable = (s: Stop) => !s.booked && !s.visitId && s.kind !== 'food'
const places = (stops: Stop[]) => stops.filter((s) => s.kind !== 'food').length

/** The day's times again after a place left or joined it: each starts after the one before; meals keep their hour */
export function reflow(stops: Stop[], firstStart: number): Stop[] {
  let t = firstStart
  return stops.map((s, i) => {
    const length = toMin(s.end) - toMin(s.start)
    const start = i === 0 ? Math.max(firstStart, s.kind === 'food' ? toMin(s.start) : 0) : Math.max(round5(t + estimateTransit(stops[i - 1], s).minutes), s.kind === 'food' ? toMin(s.start) : 0)
    t = start + length
    const next = stops[i + 1]
    const { transitToNext: _old, ...rest } = s
    void _old
    return { ...rest, start: fromMin(start), end: fromMin(start + length), ...(next ? { transitToNext: estimateTransit(s, next) } : {}) }
  })
}

/** Where a place joins a day: before the evening meal, else at the end */
function insertAt(stops: Stop[]) {
  const dinner = stops.findIndex((s) => s.kind === 'food' && toMin(s.start) >= 17 * 60)
  return dinner === -1 ? stops.length : dinner
}

const centre = (stops: Stop[]) => {
  const pts = stops.filter((s) => s.kind !== 'food')
  if (!pts.length) return null
  return { lat: pts.reduce((a, s) => a + s.lat, 0) / pts.length, lng: pts.reduce((a, s) => a + s.lng, 0) / pts.length }
}

/**
 * Moves places from the busiest days of each city to its quietest, by what's close, until no day has
 * two places more than another. Days with a planned visit, or the flight home with no time, aren't touched.
 */
export function planBalance(trip: Trip): BalancePlan {
  const plan = flightPlan(trip)
  const hidden = hiddenFlightDay(trip, plan)
  const shown = trip.days.filter((d) => d.id !== hidden)
  const lastId = shown[shown.length - 1]?.id
  const work = new Map<string, Stop[]>()
  const moves: BalanceMove[] = []
  const rows: BalancePlan['rows'] = []

  tripLegs(trip).forEach((leg, legIndex) => {
    const stay = stayOf(trip, legIndex)
    const days = leg.days.filter((d) => {
      if (d.id === hidden) return false
      if (d.stops.some((s) => s.visitId)) return false
      if (plan.depart?.dayId === d.id && !plan.depart.window) return false
      if (plan.arrive?.dayId === d.id && plan.arrive.startAt === null) return false
      return true
    })
    if (days.length < 2) return
    for (const d of days) work.set(d.id, d.stops)
    const tried = new Set<string>()
    const firstStart = (d: Day) => {
      if (plan.arrive?.dayId === d.id && plan.arrive.startAt !== null) return Math.max(FIRST_START, plan.arrive.startAt)
      if (plan.depart?.dayId === d.id && plan.depart.window) return plan.depart.window[0]
      return FIRST_START
    }
    const latest = (d: Day) => (plan.depart?.dayId === d.id && plan.depart.window ? plan.depart.window[1] : LATEST_END)

    for (let round = 0; round < 30; round++) {
      const count = (d: Day) => places(work.get(d.id)!)
      const byCount = [...days].sort((a, b) => count(a) - count(b))
      const to = byCount[0]
      const from = [...byCount].reverse().find((d) => work.get(d.id)!.some((s) => movable(s) && !tried.has(s.id)))
      if (!from || count(from) - count(to) < 2) break
      const target = work.get(to.id)!
      const anchor = centre(target) ?? stay ?? leg.destination
      const pick = work
        .get(from.id)!
        .filter((s) => movable(s) && !tried.has(s.id))
        .sort((a, b) => distanceKm(a, anchor) - distanceKm(b, anchor))[0]
      tried.add(pick.id)
      const at = insertAt(target)
      const joined = reflow([...target.slice(0, at), pick, ...target.slice(at)], firstStart(to))
      // The flight day: back where you sleep in time to check out
      const back = plan.depart?.dayId === to.id && stay ? estimateTransit(joined[joined.length - 1], stay).minutes : 0
      if (toMin(joined[joined.length - 1].end) + back > latest(to)) continue
      const nearStop = target.filter((s) => s.kind !== 'food').sort((a, b) => distanceKm(a, pick) - distanceKm(b, pick))[0]
      work.set(to.id, joined)
      const left = work.get(from.id)!.filter((s) => s.id !== pick.id)
      work.set(from.id, left.length ? reflow(left, Math.min(firstStart(from), toMin(left[0].start))) : left)
      moves.push({
        stop: pick,
        fromDay: trip.days.indexOf(from) + 1,
        toDay: trip.days.indexOf(to) + 1,
        near: nearStop ? { name: nearStop.name, transit: estimateTransit(nearStop, pick) } : null,
      })
    }
    for (const d of days)
      rows.push({ dayId: d.id, dayNumber: trip.days.indexOf(d) + 1, before: places(d.stops), after: places(work.get(d.id)!), last: d.id === lastId })
  })

  const movedDays = new Set(moves.flatMap((m) => [trip.days[m.fromDay - 1].id, trip.days[m.toDay - 1].id]))
  return {
    moves,
    rows: moves.length ? rows : [],
    changed: [...movedDays].map((dayId) => ({ dayId, stops: work.get(dayId)! })),
  }
}
