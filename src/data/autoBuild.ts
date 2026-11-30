import { explore, exploreAvailable, toPlaceInfo, type ExploreCat, type ExplorePlace } from './explore'
import { flightPlan, stayOf } from './flightPlan'
import { DEFAULT_VISIT, distanceKm, estimateTransit, fromMin, tripLegs } from './helpers'
import type { PlaceInfo, Stop, Trip } from './types'
import { visitsOnDay } from './visits'
import { T } from '../i18n'

/**
 * "Build me the trip": recommended places and restaurants for every day, around where you sleep,
 * fitted between the landing and the flight home. Places come from Google (through /api/explore).
 */

const SIGHTS_BY_INTEREST: Record<string, ExploreCat[]> = {
  'היסטוריה ותרבות': ['sights', 'museums'],
  טבע: ['nature'],
  תצפיות: ['views'],
  שופינג: ['markets'],
  אוכל: ['markets'],
}
const PER_DAY = { relaxed: 2, balanced: 4, packed: 5 } as const
const DAY_START = { relaxed: 10 * 60 + 30, balanced: 10 * 60, packed: 9 * 60 } as const
const SIGHTS_UNTIL = { relaxed: 18 * 60, balanced: 18 * 60 + 30, packed: 19 * 60 } as const
const DINNER = 19 * 60 + 30
const CHAINS = /mcdonald|burger king|kfc|starbucks|hard rock|subway|pizza hut|domino|five guys|taco bell|telepizza/i
const FOOD_TYPES = ['restaurant', 'cafe', 'coffee_shop', 'bakery', 'bar', 'food', 'meal_takeaway']

interface Cand {
  id: string
  place: PlaceInfo
  score: number
}

const round5 = (m: number) => Math.ceil(m / 5) * 5
const scoreOf = (p: ExplorePlace) => (p.rating ?? 4) * Math.log10((p.ratingCount ?? 20) + 10)

function candidates(lists: { cat: ExploreCat; places: ExplorePlace[] }[], food: boolean) {
  const seen = new Map<string, Cand>()
  for (const { cat, places } of lists)
    for (const p of places) {
      if (seen.has(p.id) || p.types.includes('lodging')) continue
      if (!food && p.types.some((t) => FOOD_TYPES.includes(t))) continue
      // Meals at sit-down restaurants: not a bakery, café or fast-food chain
      if (food && (!p.types.includes('restaurant') || ['bakery', 'cafe', 'coffee_shop'].includes(p.types[0]) || CHAINS.test(p.name))) continue
      seen.set(p.id, { id: p.id, place: toPlaceInfo(p, cat), score: scoreOf(p) })
    }
  const all = [...seen.values()]
  const good = all.filter((c) => (c.place.rating ?? 0) >= 4 && (c.place.ratingCount ?? 0) >= 50)
  return (good.length >= 6 ? good : all).sort((a, b) => b.score - a.score)
}

/** Where to sleep when nothing is booked: the middle of the best places, named after the closest one */
function areaOf(sights: Cand[]) {
  const top = sights.slice(0, 8)
  if (!top.length) return null
  const lat = top.reduce((a, c) => a + c.place.lat, 0) / top.length
  const lng = top.reduce((a, c) => a + c.place.lng, 0) / top.length
  const near = [...top].sort((a, b) => distanceKm(a.place, { lat, lng }) - distanceKm(b.place, { lat, lng }))[0]
  return { lat, lng, label: T.autoBuild.k1(near.place.name) }
}

interface DayFill {
  start: number
  /** The last place has to end by then (and, with `returnTo`, leave time to get back) */
  end: number
  count: number
  from: { lat: number; lng: number }
  returnTo?: { lat: number; lng: number }
  dinner: boolean
}

function fillDay(o: DayFill, sights: Cand[], food: Cand[], used: Set<string>) {
  const out: { c: Cand; start: number; minutes: number }[] = []
  let t = o.start
  let cur = o.from
  let lunch = !(o.start <= 13 * 60 && o.end >= 14 * 60)
  let n = 0
  const pick = (list: Cand[], maxKm: number) => {
    let best: { c: Cand; v: number } | null = null
    for (const c of list) {
      if (used.has(c.id)) continue
      const km = distanceKm(cur, c.place)
      if (km > maxKm) continue
      const v = c.score - km * 0.8
      if (!best || v > best.v) best = { c, v }
    }
    return best?.c ?? null
  }
  const tryAdd = (c: Cand | null, minutes: number, notBefore = 0, latest = o.end) => {
    if (!c) return false
    const start = Math.max(notBefore, round5(t + estimateTransit(cur, c.place).minutes))
    const back = o.returnTo ? estimateTransit(c.place, o.returnTo).minutes : 0
    if (start + minutes + back > latest) return false
    out.push({ c, start, minutes })
    used.add(c.id)
    t = start + minutes
    cur = c.place
    return true
  }
  for (;;) {
    if (!lunch && t >= 12 * 60 + 15) {
      tryAdd(pick(food, 1.5) ?? pick(food, 4), 60)
      lunch = true
      continue
    }
    if (n >= o.count) break
    const c = pick(sights, 3) ?? pick(sights, 8)
    if (!c || !tryAdd(c, DEFAULT_VISIT[c.place.kind])) break
    n++
  }
  if (!lunch && t <= 14 * 60 + 30) tryAdd(pick(food, 1.5) ?? pick(food, 4), 60)
  if (o.dinner) tryAdd(pick(food, 1.5) ?? pick(food, 5), 75, DINNER, 22 * 60 + 30)
  return out
}

export interface BuiltDay {
  dayId: string
  stops: Stop[]
  start?: string
  end?: string
}

export interface BuildResult {
  stays: ({ lat: number; lng: number; label: string } | null)[]
  days: BuiltDay[]
  /** False when no recommendations could be loaded (Google isn't set up, or the request failed) */
  found: boolean
}

export async function autoBuild(trip: Trip, onLeg: (done: number, total: number) => void): Promise<BuildResult> {
  const brief = trip.brief!
  const legs = tripLegs(trip)
  const sightCats = [...new Set<ExploreCat>(['top', ...brief.interests.flatMap((i) => SIGHTS_BY_INTEREST[i] ?? [])])]
  const foodCat: ExploreCat = brief.kosher ? 'kosher' : 'food'

  // Recommendations for each city, around what's booked or the city centre
  const pools: { sights: Cand[]; food: Cand[] }[] = []
  const stays: BuildResult['stays'] = []
  for (const [i, leg] of legs.entries()) {
    const booked = trip.lodgings?.find((l) => l.checkIn === leg.days[0].date && l.lat != null)
    const center = booked ? { lat: booked.lat!, lng: booked.lng! } : { lat: leg.destination.lat, lng: leg.destination.lng }
    const area = { center, radius: booked ? 4000 : 5000 }
    const load = (cat: ExploreCat) => explore({ cat }, area).then((places) => ({ cat, places }), () => ({ cat, places: [] as ExplorePlace[] }))
    const [sightLists, foodList] = await Promise.all([Promise.all(sightCats.map(load)), load(foodCat)])
    const sights = candidates(sightLists, false)
    pools.push({ sights, food: candidates([foodList], true) })
    stays.push(booked ? null : areaOf(sights))
    onLeg(i + 1, legs.length)
  }
  const found = exploreAvailable() && pools.some((p) => p.sights.length > 0)
  if (!found) return { stays, days: [], found }

  // Each day, from where you sleep, between the flights
  const withStays: Trip = { ...trip, brief: { ...brief, stays } }
  const plan = flightPlan(withStays)
  const used = new Set<string>()
  const days: BuiltDay[] = []
  const pace = brief.pace
  legs.forEach((leg, legIndex) => {
    const stay = stayOf(withStays, legIndex)!
    leg.days.forEach((day, k) => {
      const dayIndex = trip.days.indexOf(day)
      if (visitsOnDay(brief, dayIndex).length) return
      let start: number = DAY_START[pace]
      let end: number = SIGHTS_UNTIL[pace]
      let count: number = PER_DAY[pace]
      let dinner = true
      let returnTo: DayFill['returnTo']
      const built: BuiltDay = { dayId: day.id, stops: [] }
      if (plan.arrive?.dayId === day.id) {
        if (plan.arrive.startAt === null) return
        start = Math.max(start, plan.arrive.startAt)
        built.start = fromMin(start)
      } else if (legIndex > 0 && k === 0) {
        // Moving to the next city in the morning
        start = 14 * 60
        count = Math.max(1, count - 2)
      }
      if (plan.depart?.dayId === day.id) {
        if (!plan.depart.window) return
        start = Math.max(start, plan.depart.window[0])
        end = plan.depart.window[1]
        dinner = false
        returnTo = stay
        built.end = fromMin(plan.depart.window[1] + 10)
      }
      if (end - start < 45 && !dinner) return
      const picked = fillDay({ start, end, count, from: stay, returnTo, dinner }, pools[legIndex].sights, pools[legIndex].food, used)
      const stops: Stop[] = picked.map(({ c, start: at, minutes }, n) => ({
        id: `auto-${c.id.replace(/\W/g, '').slice(-14)}-${dayIndex}-${n}`,
        name: c.place.name,
        area: c.place.address ?? c.place.description ?? '',
        lat: c.place.lat,
        lng: c.place.lng,
        kind: c.place.kind,
        start: fromMin(at),
        end: fromMin(at + minutes),
        info: c.place,
      }))
      built.stops = stops.map((s, n) => (stops[n + 1] ? { ...s, transitToNext: estimateTransit(s, stops[n + 1]) } : s))
      built.start ??= fromMin(start)
      built.end ??= fromMin(Math.max(end, built.stops.length ? toEnd(built.stops) : 0))
      days.push(built)
    })
  })
  return { stays, days, found }
}

const toEnd = (stops: Stop[]) => {
  const last = stops[stops.length - 1].end
  return Number(last.slice(0, 2)) * 60 + Number(last.slice(3))
}
