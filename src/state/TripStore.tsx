import { planActions, type PlanOp } from '../data/aiPlan'
import { createContext, useContext, useEffect, useMemo, useReducer, type Dispatch, type ReactNode } from 'react'
import { arrayMove } from '@dnd-kit/sortable'
import { mockTrip } from '../data/mockTrip'
import { DEFAULT_VISIT, dayStart, estimateTransit, fromMin, insertStop, isoRange, nextStartAfter, reflowFrom, stopDuration, toMin } from '../data/helpers'
import { mergeKeepingVisits, syncVisitStops } from '../data/visits'
import type { Activity, Day, Destination, Expense, Lodging, PlaceInfo, SavedRestaurant, Stop, Transit, Trip, TripBrief, TripExtras } from '../data/types'
import { T } from '../i18n'
import { localizeTrip } from '../i18n/localizeTrip'

/** What screens read: the active trip plus UI state */
export interface State {
  /** The open trip. When `hasActiveTrip` is false this is an empty placeholder: screens must not show it */
  trip: Trip
  hasActiveTrip: boolean
  trips: Trip[]
  activeDayId: string
  selectedStopId: string | null
}

interface Store {
  trips: Trip[]
  activeTripId: string
  activeDayId: string
  selectedStopId: string | null
}

export type Action =
  | { type: 'setDay'; dayId: string }
  | { type: 'selectStop'; stopId: string | null }
  | { type: 'reorder'; dayId: string; from: number; to: number }
  | { type: 'addFromSuggestion'; dayId: string; suggestionId: string }
  | { type: 'toggleBooked'; stopId: string }
  | { type: 'setNeedsBooking'; stopId: string; value: boolean }
  | { type: 'setNote'; stopId: string; note: string }
  | { type: 'moveStop'; stopId: string; toDayId: string }
  | { type: 'addExpense'; expense: Expense }
  | { type: 'updateExpense'; id: string; patch: Partial<Omit<Expense, 'id'>> }
  | { type: 'removeExpense'; id: string }
  /** Planned amount per category id, in euros */
  | { type: 'setPlanned'; planned: Record<string, number> }
  /** A rebuilt route from the edit screen: each city's days and lodging moved with it */
  | { type: 'setRoute'; destination: Destination; days: Day[]; lodgings: Lodging[] }
  | { type: 'createTrip'; id: string }
  | { type: 'setupTrip'; destination: Destination; startDate: string; endDate: string; extras: TripExtras }
  | { type: 'setTripDates'; startDate: string; endDate: string }
  | { type: 'addLodging'; item: Lodging }
  | { type: 'updateLodging'; id: string; patch: Partial<Omit<Lodging, 'id'>> }
  | { type: 'addRestaurant'; item: SavedRestaurant }
  | { type: 'addActivity'; item: Activity }
  | { type: 'removeExtra'; list: keyof TripExtras; id: string }
  | { type: 'setDayHours'; dayId: string; start: string; end: string }
  /** `start` ('HH:MM') puts the place at that time; without it, it goes after the day's last stop */
  | { type: 'addPlace'; dayId: string; place: PlaceInfo; minutes?: number; start?: string; visitId?: string }
  /** A meal: at `index` in the day, at `start`; later stops move only if they'd overlap */
  | { type: 'insertPlace'; dayId: string; place: PlaceInfo; index: number; start: string; minutes: number; visitId?: string; note?: string }
  /** The route screen's drag between parts of the day, and its undo */
  | { type: 'setDayStops'; dayId: string; stops: Stop[] }
  | { type: 'setStopMinutes'; stopId: string; minutes: number }
  /** A place's name in another language (from Google); `from` is the old name, for areas named after it */
  | { type: 'renameStop'; stopId: string; from: string; name: string; area?: string; description?: string }
  | { type: 'setTransit'; stopId: string; transit: Transit }
  | { type: 'removeStop'; stopId: string }
  | { type: 'restoreDayStops'; dayId: string; stops: Stop[] }
  | { type: 'setDaysDestination'; dayIds: string[]; destination: Destination }
  /** A proposal from the AI assistant the user approved: applied as one step, creating a trip if none is open */
  | { type: 'applyPlan'; ops: PlanOp[]; newTripId: string }
  | { type: 'setBrief'; brief: TripBrief }
  | { type: 'renameTrip'; name: string }
  | { type: 'setActiveTrip'; tripId: string }
  | { type: 'deleteTrip'; tripId: string }
  | { type: 'reset' }

const STORAGE_KEY = 'trip-planner:v3'
const V2_KEY = 'trip-planner:v2'
const LEGACY_KEY = 'trip-planner:v1'

/** The bundled Lisbon & Porto trip is a sample: never opened or shown on Home by default */
export const isSampleTrip = (t: Trip) => t.id === mockTrip.id

/** Nothing is open until the user creates a trip (or opens the sample from Profile) */
const initialStore = (): Store => ({
  trips: [structuredClone(mockTrip)],
  activeTripId: '',
  activeDayId: '',
  selectedStopId: null,
})

const firstOwnTrip = (trips: Trip[]) => trips.find((t) => !isSampleTrip(t))

function load(): Store {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as Omit<Store, 'selectedStopId'>
      if (parsed?.trips?.length) return { ...parsed, trips: parsed.trips.map(localized), selectedStopId: null }
    }
    // v2 opened the sample trip by default: keep the user's trips, but don't leave the sample open
    const v2 = localStorage.getItem(V2_KEY)
    if (v2) {
      const parsed = JSON.parse(v2) as Omit<Store, 'selectedStopId'>
      if (parsed?.trips?.length) {
        const active = parsed.trips.find((t) => t.id === parsed.activeTripId)
        if (active && !isSampleTrip(active)) return { ...parsed, selectedStopId: null }
        const own = firstOwnTrip(parsed.trips)
        return { trips: parsed.trips, activeTripId: own?.id ?? '', activeDayId: own?.days[0]?.id ?? '', selectedStopId: null }
      }
    }
    // v1 stored a single trip
    const legacy = localStorage.getItem(LEGACY_KEY)
    if (legacy) {
      const old = JSON.parse(legacy) as { trip: Trip; activeDayId: string }
      if (old?.trip?.days?.length && !isSampleTrip(old.trip)) {
        return { trips: [structuredClone(mockTrip), old.trip], activeTripId: old.trip.id, activeDayId: old.activeDayId, selectedStopId: null }
      }
    }
  } catch {
    /* storage unavailable – start fresh */
  }
  return initialStore()
}

const newBudget = (): Trip['budget'] => ({
  currency: 'EUR',
  categories: mockTrip.budget.categories.map((c) => ({ ...c, spent: 0, planned: 0 })),
})

/** Placeholder when no trip is open; App never renders trip screens for it */
const NO_TRIP: Trip = { id: '', name: '', destination: null, days: [], budget: newBudget() }

/**
 * Rebuild a trip's days for a new date range. Days whose date is still in range keep their
 * stops; new dates get empty days; anything pointing at a removed day is unlinked.
 */
function withDates(trip: Trip, startDate: string, endDate: string): Trip {
  const city = trip.destination?.name ?? ''
  const byDate = new Map(trip.days.map((d) => [d.date, d]))
  const days: Day[] = isoRange(startDate, endDate).map(
    (date) => byDate.get(date) ?? { id: `${trip.id}-${date}`, date, city, title: city, stops: [], suggestions: [] },
  )
  const ids = new Set(days.map((d) => d.id))
  const keepDay = <T extends { dayId?: string }>(x: T): T => (x.dayId && !ids.has(x.dayId) ? { ...x, dayId: undefined } : x)
  return {
    ...trip,
    days,
    progress: trip.progress && ids.has(trip.progress.dayId) ? trip.progress : undefined,
    restaurants: (trip.restaurants ?? []).map(keepDay),
    activities: (trip.activities ?? []).map(keepDay),
  }
}

/** "טיול לליסבון ופורטו": rebuilt from the legs, unless the user renamed the trip */
/** Names the app wrote, in the current language (see localizeTrip) */
const CATEGORY_LABELS = Object.fromEntries(mockTrip.budget.categories.map((c) => [c.id, c.label]))
function localized(trip: Trip): Trip {
  const t = localizeTrip(trip, CATEGORY_LABELS)
  return { ...t, name: autoName(t) }
}

function autoName(trip: Trip) {
  if (!/^(טיול ל|Trip to )/.test(trip.name)) return trip.name
  const names: string[] = []
  for (const d of trip.days) {
    const n = (d.destination ?? trip.destination)?.name
    if (n && !names.includes(n)) names.push(n)
  }
  if (!names.length) return trip.name
  const joined = names.length === 1 ? names[0] : T.TripStore.k3(names.slice(0, -1).join(', '), names[names.length - 1])
  return T.TripStore.k2(joined)
}

const mapDay = (trip: Trip, dayId: string, fn: (d: Day) => Day): Trip => ({
  ...trip,
  days: trip.days.map((d) => (d.id === dayId ? fn(d) : d)),
})

const mapStop = (trip: Trip, stopId: string, fn: (s: Stop) => Stop): Trip => ({
  ...trip,
  days: trip.days.map((d) => ({ ...d, stops: d.stops.map((s) => (s.id === stopId ? fn(s) : s)) })),
})

/** Actions that only touch the active trip */
function tripReducer(trip: Trip, action: Action): { trip: Trip; selectedStopId?: string | null } {
  switch (action.type) {
    case 'reorder':
      return {
        trip: mapDay(trip, action.dayId, (d) => {
          if (d.stops.length < 2) return d
          // A visit's stops stay at their times; only the day's other stops change order
          const pinned = d.stops.filter((s) => s.visitId)
          const free = d.stops.filter((s) => !s.visitId)
          if (free.length < 2) return d
          const from = free.indexOf(d.stops[action.from])
          const to = free.indexOf(d.stops[action.to])
          if (from < 0 || to < 0) return d
          const legs = free.map((s) => s.transitToNext)
          const moved = arrayMove(free, from, to).map((s, i) => ({ ...s, transitToNext: legs[i] }))
          return { ...d, stops: mergeKeepingVisits(reflowFrom(moved, toMin(free[0].start)), pinned) }
        }),
      }
    case 'addFromSuggestion': {
      let addedId: string | null = null
      const next = mapDay(trip, action.dayId, (d) => {
        const sug = d.suggestions.find((g) => g.id === action.suggestionId)
        if (!sug) return d
        const start = nextStartAfter(d.stops, sug.travel.minutes)
        addedId = `x-${sug.id}-${Date.now().toString(36)}`
        const stop: Stop = {
          id: addedId,
          name: sug.name,
          area: sug.area,
          lat: sug.lat,
          lng: sug.lng,
          kind: sug.kind,
          start: fromMin(start),
          end: fromMin(start + sug.durationMin),
          heritage: sug.kind === 'heritage',
        }
        const stops = d.stops.map((s, i) => (i === d.stops.length - 1 ? { ...s, transitToNext: sug.travel } : s))
        return { ...d, stops: [...stops, stop], suggestions: d.suggestions.filter((g) => g.id !== sug.id) }
      })
      return { trip: next, selectedStopId: addedId }
    }
    case 'toggleBooked':
      return { trip: mapStop(trip, action.stopId, (s) => ({ ...s, booked: !s.booked })) }
    case 'setNeedsBooking':
      return { trip: mapStop(trip, action.stopId, (s) => ({ ...s, needsBooking: action.value })) }
    case 'setNote':
      return { trip: mapStop(trip, action.stopId, (s) => ({ ...s, note: action.note })) }
    case 'moveStop': {
      const from = trip.days.find((d) => d.stops.some((s) => s.id === action.stopId))
      if (!from || from.id === action.toDayId) return { trip }
      const stop = from.stops.find((s) => s.id === action.stopId)!
      const days = trip.days.map((d) => {
        if (d.id === from.id) {
          const rest = d.stops.filter((s) => s.id !== action.stopId)
          return { ...d, stops: rest.length ? reflowFrom(rest, toMin(rest[0].start)) : [] }
        }
        if (d.id === action.toDayId) {
          const start = nextStartAfter(d.stops, 20)
          const stops = d.stops.map((s, i) =>
            i === d.stops.length - 1 ? { ...s, transitToNext: { mode: 'walk' as const, minutes: 20 } } : s,
          )
          const moved: Stop = { ...stop, start: fromMin(start), end: fromMin(start + stopDuration(stop)) }
          delete moved.transitToNext
          return { ...d, stops: [...stops, moved] }
        }
        return d
      })
      return { trip: { ...trip, days } }
    }
    case 'addExpense':
      return { trip: { ...trip, expenses: [...(trip.expenses ?? []), action.expense] } }
    case 'updateExpense':
      return { trip: { ...trip, expenses: (trip.expenses ?? []).map((e) => (e.id === action.id ? { ...e, ...action.patch } : e)) } }
    case 'removeExpense':
      return { trip: { ...trip, expenses: (trip.expenses ?? []).filter((e) => e.id !== action.id) } }
    case 'setPlanned':
      return {
        trip: {
          ...trip,
          budget: { ...trip.budget, categories: trip.budget.categories.map((c) => (c.id in action.planned ? { ...c, planned: action.planned[c.id] } : c)) },
        },
      }
    case 'setupTrip': {
      const { destination, startDate, endDate, extras } = action
      // Activities/restaurants picked during setup refer to days by date; map them to the new day ids
      const base = withDates({ ...trip, name: T.TripStore.k2(destination.name), destination, days: [] }, startDate, endDate)
      return { trip: { ...base, ...extras } }
    }
    case 'setRoute': {
      const ids = new Set(action.days.map((d) => d.id))
      const keepDay = <T extends { dayId?: string }>(x: T): T => (x.dayId && !ids.has(x.dayId) ? { ...x, dayId: undefined } : x)
      const next: Trip = {
        ...trip,
        destination: action.destination,
        days: action.days,
        lodgings: action.lodgings,
        progress: trip.progress && action.days.some((d) => d.stops.some((s) => s.id === trip.progress?.stopId)) ? trip.progress : undefined,
        restaurants: (trip.restaurants ?? []).map(keepDay),
        activities: (trip.activities ?? []).map(keepDay),
      }
      return { trip: { ...next, name: autoName(next) } }
    }
    case 'setTripDates':
      return { trip: withDates(trip, action.startDate, action.endDate) }
    case 'addLodging':
      return { trip: { ...trip, lodgings: [...(trip.lodgings ?? []), action.item] } }
    case 'updateLodging':
      return { trip: { ...trip, lodgings: (trip.lodgings ?? []).map((l) => (l.id === action.id ? { ...l, ...action.patch } : l)) } }
    case 'addRestaurant':
      return { trip: { ...trip, restaurants: [...(trip.restaurants ?? []), action.item] } }
    case 'addActivity':
      return { trip: { ...trip, activities: [...(trip.activities ?? []), action.item] } }
    case 'removeExtra':
      return { trip: { ...trip, [action.list]: (trip[action.list] ?? []).filter((x) => x.id !== action.id) } }
    case 'setDayHours':
      return {
        trip: mapDay(trip, action.dayId, (d) => reflowDay({ ...d, startTime: action.start, endTime: action.end })),
      }
    case 'addPlace': {
      const { place } = action
      const id = `p-${place.ref.replace(/\W/g, '')}-${Date.now().toString(36)}`
      const next = mapDay(trip, action.dayId, (d) => {
        if (action.start) {
          // At a chosen time: slot it in by start time, and fix the travel to and from it
          const minutes = action.minutes ?? DEFAULT_VISIT[place.kind]
          const at = toMin(action.start)
          const stop: Stop = {
            id,
            name: place.name,
            area: place.address ?? place.description ?? '',
            lat: place.lat,
            lng: place.lng,
            kind: place.kind,
            start: fromMin(at),
            end: fromMin(at + minutes),
            info: place,
            ...(action.visitId ? { visitId: action.visitId } : {}),
          }
          const stops = [...d.stops, stop].sort((a, b) => toMin(a.start) - toMin(b.start))
          const i = stops.indexOf(stop)
          return {
            ...d,
            stops: stops.map((s, j) => {
              if (j === i - 1) return { ...s, transitToNext: estimateTransit(s, stop) }
              if (j === i) {
                const after = stops[i + 1]
                return after ? { ...s, transitToNext: estimateTransit(s, after) } : s
              }
              return s
            }),
          }
        }
        const prev = d.stops[d.stops.length - 1]
        const travel = prev ? estimateTransit(prev, place) : undefined
        const minutes = action.minutes ?? DEFAULT_VISIT[place.kind]
        const start = nextStartAfter(d.stops, travel?.minutes ?? 0, toMin(dayStart(d)))
        const stop: Stop = {
          id,
          name: place.name,
          area: place.address ?? place.description ?? '',
          lat: place.lat,
          lng: place.lng,
          kind: place.kind,
          start: fromMin(start),
          end: fromMin(start + minutes),
          info: place,
        }
        const stops = d.stops.map((s, i) => (i === d.stops.length - 1 ? { ...s, transitToNext: travel } : s))
        return { ...d, stops: [...stops, stop] }
      })
      return { trip: next, selectedStopId: id }
    }
    case 'insertPlace': {
      const { place } = action
      const id = `p-${place.ref.replace(/\W/g, '')}-${Date.now().toString(36)}`
      const at = toMin(action.start)
      const stop: Stop = {
        id,
        name: place.name,
        area: place.address ?? place.description ?? '',
        lat: place.lat,
        lng: place.lng,
        kind: place.kind,
        start: fromMin(at),
        end: fromMin(at + action.minutes),
        info: place,
        ...(action.visitId ? { visitId: action.visitId } : {}),
        ...(action.note ? { note: action.note } : {}),
      }
      return { trip: mapDay(trip, action.dayId, (d) => ({ ...d, stops: insertStop(d.stops, Math.max(0, Math.min(action.index, d.stops.length)), stop).stops })) }
    }
    case 'renameStop': {
      const named = mapDayOfStop(trip, action.stopId, (d) => ({
        ...d,
        stops: d.stops.map((s) =>
          s.id === action.stopId
            ? { ...s, name: action.name, area: action.area ?? s.area, info: s.info && { ...s.info, name: action.name, address: action.area ?? s.info.address, description: action.description ?? s.info.description } }
            : s,
        ),
      }))
      const stays = named.brief?.stays?.map((x) => (x && x.label.includes(action.from) ? { ...x, label: x.label.replace(action.from, action.name) } : x))
      return { trip: stays ? { ...named, brief: { ...named.brief!, stays } } : named }
    }
    case 'setDayStops':
      return { trip: mapDay(trip, action.dayId, (d) => ({ ...d, stops: action.stops })) }
    case 'setStopMinutes':
      return {
        trip: mapDayOfStop(trip, action.stopId, (d) =>
          reflowDay({
            ...d,
            stops: d.stops.map((s) => (s.id === action.stopId ? { ...s, end: fromMin(toMin(s.start) + Math.max(5, action.minutes)) } : s)),
          }),
        ),
      }
    case 'setTransit':
      return {
        trip: mapDayOfStop(trip, action.stopId, (d) =>
          reflowDay({ ...d, stops: d.stops.map((s) => (s.id === action.stopId ? { ...s, transitToNext: action.transit } : s)) }),
        ),
      }
    case 'removeStop':
      return {
        trip: mapDayOfStop(trip, action.stopId, (d) => reflowDay({ ...d, stops: d.stops.filter((s) => s.id !== action.stopId) }, d.stops[0]?.start)),
        selectedStopId: null,
      }
    case 'setBrief':
      // A visit that moved takes its stops along
      return { trip: { ...trip, days: syncVisitStops(trip, action.brief), brief: action.brief } }
    case 'renameTrip':
      return { trip: { ...trip, name: action.name.trim() || trip.name } }
    case 'setDaysDestination': {
      // Split the trip into legs: these days now take place in `destination`
      const ids = new Set(action.dayIds)
      const days = trip.days.map((d) =>
        ids.has(d.id)
          ? {
              ...d,
              destination: action.destination.id === trip.destination?.id ? undefined : action.destination,
              city: action.destination.name,
              title: action.destination.name,
            }
          : d,
      )
      const next = { ...trip, days }
      return { trip: { ...next, name: autoName(next) } }
    }
    case 'restoreDayStops':
      // Undo a removal: put the day's stops back exactly as they were (times and travel included)
      return { trip: mapDay(trip, action.dayId, (d) => ({ ...d, stops: action.stops })) }
    default:
      return { trip }
  }
}

/**
 * Re-time a day's stops, keeping each visit's length and travel times. Starts at the day's own start
 * hour if one was set, otherwise where the day already started (so removing the first stop doesn't
 * jump the day to the default 10:00).
 */
const reflowDay = (d: Day, previousFirstStart?: string): Day => {
  if (!d.stops.length) return d
  const free = d.stops.filter((s) => !s.visitId)
  const pinned = d.stops.filter((s) => s.visitId)
  if (!free.length) return d
  const start = d.startTime ?? (pinned.length ? free[0].start : (previousFirstStart ?? free[0].start ?? dayStart(d)))
  return { ...d, stops: mergeKeepingVisits(reflowFrom(free, toMin(start)), pinned) }
}

const mapDayOfStop = (trip: Trip, stopId: string, fn: (d: Day) => Day): Trip => ({
  ...trip,
  days: trip.days.map((d) => (d.stops.some((s) => s.id === stopId) ? fn(d) : d)),
})

function reducer(store: Store, action: Action): Store {
  switch (action.type) {
    case 'setDay':
      return { ...store, activeDayId: action.dayId, selectedStopId: null }
    case 'selectStop':
      return { ...store, selectedStopId: action.stopId }
    case 'createTrip': {
      const trip: Trip = { id: action.id, name: T.TripStore.k1, destination: null, days: [], budget: newBudget() }
      return { trips: [...store.trips, trip], activeTripId: trip.id, activeDayId: '', selectedStopId: null }
    }
    case 'setActiveTrip': {
      const trip = store.trips.find((t) => t.id === action.tripId)
      if (!trip) return store
      return { ...store, activeTripId: trip.id, activeDayId: trip.progress?.dayId ?? trip.days[0]?.id ?? '', selectedStopId: null }
    }
    case 'deleteTrip': {
      const trips = store.trips.filter((t) => t.id !== action.tripId)
      if (trips.length === 0) return initialStore()
      if (store.activeTripId !== action.tripId) return { ...store, trips }
      // Fall back to another of the user's own trips, never to the sample
      const own = firstOwnTrip(trips)
      return { trips, activeTripId: own?.id ?? '', activeDayId: own?.progress?.dayId ?? own?.days[0]?.id ?? '', selectedStopId: null }
    }
    case 'applyPlan': {
      let s = store.trips.some((t) => t.id === store.activeTripId) ? store : reducer(store, { type: 'createTrip', id: action.newTripId })
      for (const op of action.ops) {
        const trip = s.trips.find((t) => t.id === s.activeTripId)
        if (!trip) break
        for (const a of planActions(trip, op)) s = reducer(s, a)
      }
      return s
    }
    case 'reset': {
      // Restore only the sample trip; the user's own trips stay
      const trips = [structuredClone(mockTrip), ...store.trips.filter((t) => !isSampleTrip(t))]
      if (store.activeTripId === mockTrip.id) return { ...store, trips, activeDayId: mockTrip.progress!.dayId, selectedStopId: null }
      return { ...store, trips }
    }
    default: {
      const active = store.trips.find((t) => t.id === store.activeTripId)
      if (!active) return store // no trip open: trip actions do nothing
      const res = tripReducer(active, action)
      if (res.trip === active) return store
      const next: Store = { ...store, trips: store.trips.map((t) => (t.id === active.id ? res.trip : t)) }
      if (res.selectedStopId !== undefined) next.selectedStopId = res.selectedStopId
      if (action.type === 'addFromSuggestion' || action.type === 'addPlace' || action.type === 'insertPlace') next.activeDayId = action.dayId
      if (action.type === 'setupTrip') next.activeDayId = res.trip.days[0]?.id ?? ''
      if ((action.type === 'setTripDates' || action.type === 'setRoute') && !res.trip.days.some((d) => d.id === store.activeDayId)) {
        next.activeDayId = res.trip.progress?.dayId ?? res.trip.days[0]?.id ?? ''
        next.selectedStopId = null
      }
      return next
    }
  }
}

const Ctx = createContext<{ state: State; dispatch: Dispatch<Action> } | null>(null)

export function TripProvider({ children }: { children: ReactNode }) {
  const [store, dispatch] = useReducer(reducer, undefined, load)

  useEffect(() => {
    try {
      const { trips, activeTripId, activeDayId } = store
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ trips, activeTripId, activeDayId }))
    } catch {
      /* ignore */
    }
  }, [store])

  const state = useMemo<State>(() => {
    const active = store.trips.find((t) => t.id === store.activeTripId)
    return {
      trip: active ?? NO_TRIP,
      hasActiveTrip: !!active,
      trips: store.trips,
      activeDayId: store.activeDayId,
      selectedStopId: store.selectedStopId,
    }
  }, [store])

  return <Ctx.Provider value={{ state, dispatch }}>{children}</Ctx.Provider>
}

export function useTrip() {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useTrip must be used inside TripProvider')
  return ctx
}

export function findStop(trip: Trip, stopId: string) {
  for (const day of trip.days) {
    const index = day.stops.findIndex((s) => s.id === stopId)
    if (index !== -1) return { day, stop: day.stops[index], index }
  }
  return null
}
