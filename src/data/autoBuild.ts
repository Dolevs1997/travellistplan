import { explore, exploreAvailable, toPlaceInfo, type ExploreCat, type ExplorePlace } from './explore'
import { flightPlan, stayOf, transferPlans } from './flightPlan'
import { suggestStay } from './bookingLinks'
import { openDuring } from './dayParts'
import { hoursOn } from './explore'
import { DEFAULT_VISIT, distanceKm, estimateTransit, fromMin, tripLegs } from './helpers'
import type { PlaceInfo, Stop, Trip, TripBrief } from './types'
import { visitsOnDay } from './visits'
import { restaurant } from './eat'
import { detailsToExplore } from './placeFull'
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
/** Places that sell food but aren't a lunch or dinner */
const NOT_A_MEAL = ['bakery', 'cafe', 'coffee_shop', 'ice_cream_shop', 'dessert_shop', 'confectionery', 'juice_shop', 'donut_shop']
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
      if (food && (!p.types.includes('restaurant') || p.types.some((t) => NOT_A_MEAL.includes(t)) || CHAINS.test(p.name))) continue
      seen.set(p.id, { id: p.id, place: toPlaceInfo(p, cat), score: scoreOf(p) })
    }
  const all = [...seen.values()]
  const good = all.filter((c) => (c.place.rating ?? 0) >= 4 && (c.place.ratingCount ?? 0) >= 50)
  return (good.length >= 6 ? good : all).sort((a, b) => b.score - a.score)
}

/**
 * Must-see places picked before the trip existed (from a destination's page) go to the top of the list,
 * so each becomes a day's main place. One that the searches missed is fetched by its id, if it's in this city.
 */
async function withMustSee(sights: Cand[], ids: string[] | undefined, center: { lat: number; lng: number }) {
  if (!ids?.length) return sights
  const top = (sights[0]?.score ?? 0) + 1
  const out = [...sights]
  for (const id of ids) {
    const i = out.findIndex((c) => c.id === id)
    if (i >= 0) {
      out[i] = { ...out[i], score: top }
      continue
    }
    const g = await restaurant(id).catch(() => null)
    if (!g || distanceKm(g, center) > 25) continue
    const p = detailsToExplore(g)
    out.push({ id: p.id, place: toPlaceInfo(p), score: top })
  }
  return out.sort((a, b) => b.score - a.score)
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

/** Big, famous museums and sites take longer, and are best booked ahead */
const TICKETED = /castle|palace|fortress|amphithea|archaeolog|monastery|museum|gallery|טירה|ארמון|מבצר|אמפית|ארכאולוג|ארכיאולוג|מנזר|מוזיאון|גלרי/i
const OPEN_AIR = /piazza|plaza|square|fountain|bridge|ponte|fontana|כיכר|פיאצה|מזרקת|גשר|פונטה/i
/** A famous museum, or a famous castle, palace or ancient site – not a square, fountain or bridge */
const famous = (p: PlaceInfo) =>
  (p.kind === 'museum' && (p.ratingCount ?? 0) >= 30000) || (p.kind === 'heritage' && (p.ratingCount ?? 0) >= 60000 && !OPEN_AIR.test(p.name) && TICKETED.test(`${p.description ?? ''} ${p.name}`))
const visitMinutes = (p: PlaceInfo) => (famous(p) ? (p.kind === 'museum' ? 150 : 120) : DEFAULT_VISIT[p.kind])

/** The same place twice: the same spot (a statue inside its museum, a cathedral on its square) or a branch of a chain */
const nameKey = (name: string) => name.toLowerCase().split(/\s[-–(|]|,/)[0].trim()

interface DayFill {
  date: string
  start: number
  /** The last place has to end by then (and, with `returnTo`, leave time to get back) */
  end: number
  count: number
  from: { lat: number; lng: number }
  returnTo?: { lat: number; lng: number }
  dinner: boolean
  /** This day's highlight: visited first, and the day's other places are around it */
  anchor?: Cand
  /** The other days' highlights, left for them */
  reserved?: Set<string>
}

/** How many of a city's best-known places per day are shared out by the days' highlights */
const STARS_PER_DAY = 2

/** Highlights this far apart go to different days; closer ones are seen on the same walk */
const ANCHOR_GAP_KM = 1.5

/**
 * One highlight per day, best first, each in another part of the city, so the city's most famous
 * places aren't all seen on the first day.
 */
function pickAnchors(sights: Cand[], days: number, free: (c: Cand) => boolean) {
  const out: Cand[] = []
  for (const c of [...sights].sort((a, b) => b.score - a.score)) {
    if (out.length >= days) break
    if (!free(c) || c.place.kind === 'food') continue
    if (out.some((a) => distanceKm(a.place, c.place) < ANCHOR_GAP_KM || nameKey(a.place.name) === nameKey(c.place.name))) continue
    out.push(c)
  }
  return out
}

function fillDay(o: DayFill, sights: Cand[], food: Cand[], used: Set<string>, spots: { lat: number; lng: number; kind?: string }[], names: Set<string>) {
  const out: { c: Cand; start: number; minutes: number }[] = []
  let t = o.start
  let cur = o.from
  let lunch = !(o.start <= 13 * 60 && o.end >= 14 * 60)
  let n = 0
  const pick = (list: Cand[], maxKm: number, minutes?: number, notBefore = 0, latest = o.end) => {
    let best: { c: Cand; v: number } | null = null
    for (const c of list) {
      if (used.has(c.id) || names.has(nameKey(c.place.name)) || o.reserved?.has(c.id)) continue
      // Parks are big: the same park can come under two names far apart
      if (spots.some((s) => distanceKm(s, c.place) < (c.place.kind === 'nature' || s.kind === 'nature' ? 0.8 : 0.15))) continue
      const km = distanceKm(cur, c.place)
      if (km > maxKm) continue
      // Closed then (a museum on its day off, a restaurant between lunch and dinner)
      const at = Math.max(notBefore, round5(t + estimateTransit(cur, c.place).minutes))
      const length = minutes ?? visitMinutes(c.place)
      if (openDuring(hoursOn(c.place.hoursText, o.date), at, at + length) === false) continue
      // No time for it (a short morning before a flight): a shorter visit may still fit
      if (at + length + (o.returnTo ? estimateTransit(c.place, o.returnTo).minutes : 0) > latest) continue
      // Close by counts for more than famous: a day stays in one part of the city instead of crossing it
      const v = c.score - km * 3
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
    names.add(nameKey(c.place.name))
    if (c.place.kind !== 'food') spots.push(c.place)
    t = start + minutes
    cur = c.place
    return true
  }
  // The day's highlight first (if it's open then and there's time), the rest around it
  if (o.anchor && !used.has(o.anchor.id) && openDuring(hoursOn(o.anchor.place.hoursText, o.date), t, t + visitMinutes(o.anchor.place)) !== false && tryAdd(o.anchor, visitMinutes(o.anchor.place))) n++
  for (;;) {
    if (!lunch && t >= 12 * 60 + 15) {
      tryAdd(pick(food, 1.5, 60) ?? pick(food, 4, 60), 60)
      lunch = true
      continue
    }
    if (n >= o.count) break
    const c = pick(sights, 3) ?? pick(sights, 8)
    if (!c || !tryAdd(c, visitMinutes(c.place))) break
    n++
  }
  if (!lunch && t <= 14 * 60 + 30) tryAdd(pick(food, 1.5, 60) ?? pick(food, 4, 60), 60)
  if (o.dinner) tryAdd(pick(food, 1.5, 75, DINNER, 22 * 60 + 30) ?? pick(food, 5, 75, DINNER, 22 * 60 + 30), 75, DINNER, 22 * 60 + 30)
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
  /** The place suggested in each city, when the trip asked for one */
  staySuggestions?: TripBrief['staySuggestions']
  days: BuiltDay[]
  /** False when no recommendations could be loaded (Google isn't set up, or the request failed) */
  found: boolean
}

/**
 * Builds every day, or with `only` just those days (after the flight times changed): the other days keep
 * their places, and none of them is picked again.
 */
export async function autoBuild(trip: Trip, onLeg: (done: number, total: number) => void, only?: string[]): Promise<BuildResult> {
  const brief = trip.brief!
  const legs = tripLegs(trip)
  const wanted = (legIndex: number) => !only || legs[legIndex].days.some((d) => only.includes(d.id))
  // The traveller's interests first, then the rest, so a long stay doesn't run out of places
  const sightCats = [...new Set<ExploreCat>(['top', ...brief.interests.flatMap((i) => SIGHTS_BY_INTEREST[i] ?? []), 'sights', 'museums', 'views', 'markets', 'nature'])]
  const foodCat: ExploreCat = brief.kosher ? 'kosher' : 'food'

  // Recommendations for each city, around what's booked or the city centre
  const pools: { sights: Cand[]; food: Cand[] }[] = []
  const stays: BuildResult['stays'] = []
  for (const [i, leg] of legs.entries()) {
    if (!wanted(i)) {
      pools.push({ sights: [], food: [] })
      stays.push(brief.stays?.[i] ?? null)
      continue
    }
    const booked = trip.lodgings?.find((l) => l.checkIn === leg.days[0].date && l.lat != null)
    const center = booked ? { lat: booked.lat!, lng: booked.lng! } : { lat: leg.destination.lat, lng: leg.destination.lng }
    const area = { center, radius: booked ? 4000 : 5000 }
    // A wider circle too: each search returns at most 20 places
    const wide = { center, radius: 12000 }
    const load = (cat: ExploreCat, where = area) => explore({ cat }, where).then((places) => ({ cat, places }), () => ({ cat, places: [] as ExplorePlace[] }))
    const near = { center, radius: 1800 }
    const [sightLists, wideLists, foodLists] = await Promise.all([
      Promise.all(sightCats.map((c) => load(c))),
      Promise.all((['top', 'sights'] as ExploreCat[]).map((c) => load(c, wide))),
      Promise.all([load(foodCat), load(foodCat, near), load(foodCat, { center, radius: 3000 })]),
    ])
    const sights = await withMustSee(candidates([...sightLists, ...wideLists], false), brief.mustSeeIds, center)
    pools.push({ sights, food: candidates(foodLists, true) })
    stays.push(only ? (brief.stays?.[i] ?? null) : booked ? null : areaOf(sights))
    onLeg(i + 1, legs.length)
  }
  const found = exploreAvailable() && pools.some((p) => p.sights.length > 0)
  if (!found) return { stays, days: [], found }

  // A hotel or apartment in each city that isn't booked, near the recommended area; the days are built around it
  let staySuggestions: BuildResult['staySuggestions']
  if (brief.lodgingMode === 'suggest' && !only) {
    staySuggestions = await Promise.all(stays.map((area) => (area ? suggestStay(brief, area) : Promise.resolve(null))))
    staySuggestions.forEach((s, i) => {
      if (s?.name) stays[i] = { lat: s.lat, lng: s.lng, label: s.name }
    })
  }

  // Each day, from where you sleep, between the flights
  const withStays: Trip = { ...trip, brief: { ...brief, stays } }
  const plan = flightPlan(withStays)
  const moves = transferPlans(withStays)
  const used = new Set<string>()
  const names = new Set<string>()
  const days: BuiltDay[] = []
  const pace = brief.pace
  // Rebuilding some days: what the other days already have isn't picked again
  const kept = only ? trip.days.filter((d) => !only.includes(d.id)).flatMap((d) => d.stops) : []
  for (const s of kept) {
    if (s.info?.ref) used.add(s.info.ref)
    names.add(nameKey(s.name))
  }
  legs.forEach((leg, legIndex) => {
    if (!wanted(legIndex)) return
    const stay = stayOf(withStays, legIndex)!
    // Places already in this city's days, so the same spot isn't visited twice under another name
    const spots: { lat: number; lng: number; kind?: string }[] = leg.days
      .filter((d) => only && !only.includes(d.id))
      .flatMap((d) => d.stops.filter((s) => s.kind !== 'food').map((s) => ({ lat: s.lat, lng: s.lng, kind: s.kind })))
    // Days of this city that get places: the city's good places are shared out between them,
    // so the last days aren't left with nothing once the first ones took the most
    const toBuild = leg.days.filter((day) => (!only || only.includes(day.id)) && !visitsOnDay(brief, trip.days.indexOf(day)).length && !(plan.depart?.dayId === day.id && !plan.depart.window))
    const free = (c: Cand) => !used.has(c.id) && !names.has(nameKey(c.place.name))
    let daysLeft = toBuild.length
    const anchors = pickAnchors(pools[legIndex].sights, toBuild.length, free)
    const stars = new Set(
      [...pools[legIndex].sights]
        .filter(free)
        .sort((a, b) => b.score - a.score)
        .slice(0, toBuild.length * STARS_PER_DAY)
        .map((c) => c.id),
    )
    const anchorOf = new Map(toBuild.map((d, i) => [d.id, anchors[i]] as const))
    // Each famous place belongs to the day of the highlight nearest it (the Sistine Chapel with St Peter's)
    const starDay = new Map<string, string>()
    for (const id of stars) {
      const c = pools[legIndex].sights.find((x) => x.id === id)!
      let best: { dayId: string; km: number } | null = null
      for (const [dayId, a] of anchorOf) {
        if (!a) continue
        const km = distanceKm(a.place, c.place)
        if (!best || km < best.km) best = { dayId, km }
      }
      if (best) starDay.set(id, best.dayId)
    }
    for (const [dayId, a] of anchorOf) if (a) starDay.set(a.id, dayId)
    // Days already built: what they didn't take is free for the days after
    const builtDays = new Set<string>()
    leg.days.forEach((day) => {
      if (only && !only.includes(day.id)) return
      const dayIndex = trip.days.indexOf(day)
      if (visitsOnDay(brief, dayIndex).length) return
      let start: number = DAY_START[pace]
      let end: number = SIGHTS_UNTIL[pace]
      const share = toBuild.includes(day) ? Math.ceil(pools[legIndex].sights.filter(free).length / Math.max(1, daysLeft)) : PER_DAY[pace]
      if (toBuild.includes(day)) daysLeft--
      const count: number = Math.max(1, Math.min(PER_DAY[pace], share))
      let dinner = true
      let returnTo: DayFill['returnTo']
      const built: BuiltDay = { dayId: day.id, stops: [] }
      if (plan.arrive?.dayId === day.id) {
        if (plan.arrive.startAt === null) return
        start = Math.max(start, plan.arrive.startAt)
        built.start = fromMin(start)
      } else if (moves.has(day.id)) {
        // Moving to the next city in the morning: places start after checking in there
        const startAt = moves.get(day.id)!.startAt
        if (startAt === null) return
        start = Math.max(start, startAt)
        built.start = fromMin(start)
      }
      if (plan.depart?.dayId === day.id) {
        if (!plan.depart.window) return
        start = plan.depart.window[0] // The morning before checking out may start a little earlier than usual
        end = plan.depart.window[1]
        dinner = false
        returnTo = stay
        built.end = fromMin(plan.depart.window[1] + 10)
      }
      if (end - start < 45 && !dinner) return
      const anchor = anchorOf.get(day.id)
      const reserved = new Set([...starDay].filter(([id, d]) => d !== day.id && !builtDays.has(d) && !used.has(id)).map(([id]) => id))
      builtDays.add(day.id)
      const picked = fillDay({ date: day.date, start, end, count, from: stay, returnTo, dinner, anchor, reserved }, pools[legIndex].sights, pools[legIndex].food, used, spots, names)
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
        ...(famous(c.place) ? { needsBooking: true } : {}),
      }))
      built.stops = stops.map((s, n) => (stops[n + 1] ? { ...s, transitToNext: estimateTransit(s, stops[n + 1]) } : s))
      built.start ??= fromMin(start)
      built.end ??= fromMin(Math.max(end, built.stops.length ? toEnd(built.stops) : 0))
      days.push(built)
    })
  })
  return { stays, staySuggestions, days, found }
}

const toEnd = (stops: Stop[]) => {
  const last = stops[stops.length - 1].end
  return Number(last.slice(0, 2)) * 60 + Number(last.slice(3))
}
