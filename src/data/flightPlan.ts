import { airportMinutes, nearestAirport } from './airports'
import { fromMin, toMin, tripLegs } from './helpers'
import { hoursLabel, recommendedMode, transferOptions, type TransferMode } from './transport'
import type { Trip, TripFlights } from './types'
import { T, tv } from '../i18n'

/**
 * The first and last day around the flights: landing, passports and bags, the ride to where you sleep;
 * and on the way home checking out, collecting the bags and reaching the airport three hours before take-off.
 * Computed from the trip (flight times on the brief, lodging, or the recommended area), not stored.
 */

/** When the flight times aren't known yet: landing around noon, flying home in the evening */
export const DEFAULT_FLIGHTS: TripFlights = { known: false, arrive: '13:00', depart: '19:00' }
const PASSPORTS = 45
const BEFORE_TAKEOFF = 180
const CHECK_OUT = 11 * 60
const ROOM_READY = 14 * 60

export type FlightRowKind = 'plane' | 'pass' | 'car' | 'bed' | 'bag'
export interface FlightRow {
  time: number
  kind: FlightRowKind
  title: string
  sub: string
  /** A fixed point (a card), or a stretch of the way (a light row) */
  card: boolean
}

export interface Stay {
  lat: number
  lng: number
  name: string
}

/** Where you sleep in a leg: the lodging you added, else the recommended area, else the centre of town */
export function stayOf(trip: Trip, legIndex: number): Stay | null {
  const leg = tripLegs(trip)[legIndex]
  if (!leg) return null
  const checkIn = leg.days[0].date
  const lodging = trip.lodgings?.find((l) => l.checkIn === checkIn && l.lat != null && l.lng != null)
  if (lodging) return { lat: lodging.lat!, lng: lodging.lng!, name: lodging.name }
  const area = trip.brief?.stays?.[legIndex]
  if (area) return { lat: area.lat, lng: area.lng, name: area.label }
  return { lat: leg.destination.lat, lng: leg.destination.lng, name: T.flightPlan.k22(leg.destination.name) }
}

/** "HH:MM" for minutes that may pass midnight either way */
export const clockOf = (m: number) => fromMin(((m % 1440) + 1440) % 1440)

export interface ArrivalPlan {
  dayId: string
  rows: FlightRow[]
  /** When the day's places can start; null when you land too late for them */
  startAt: number | null
}
export interface DeparturePlan {
  dayId: string
  /** Rows before the day's places (checking out) and after them (bags, airport, take-off) */
  before: FlightRow[]
  after: FlightRow[]
  /** The time for places between checking out and collecting the bags; null when there's none */
  window: [number, number] | null
  /**
   * An early flight (leaving the hotel by 10:00, no time for anything first): the day before is the trip's
   * last day and ends with this flight; the flight's own day isn't shown when nothing else is on it
   */
  early?: { eveId: string; takeoff: number; leave: number; drive: number; flightNo?: string }
}

/** Leaving the hotel by then with no time before it: the flight belongs to the evening before */
const EARLY_LEAVE = 10 * 60
/** The earliest a morning before a flight starts */
const MORNING = 9 * 60 + 30

/** The flight day to leave out of the day lists: an early flight with nothing else planned that day */
export function hiddenFlightDay(trip: Trip, plan = flightPlan(trip)) {
  const d = plan.depart
  if (!d?.early) return null
  const day = trip.days.find((x) => x.id === d.dayId)
  return day && day.stops.length === 0 ? day.id : null
}

/** The days to show, without an early flight's empty day */
export const shownDays = (trip: Trip) => {
  const hidden = hiddenFlightDay(trip)
  return hidden ? trip.days.filter((d) => d.id !== hidden) : trip.days
}

export function flightPlan(trip: Trip): { arrive: ArrivalPlan | null; depart: DeparturePlan | null } {
  const flights = trip.brief?.flights
  const legs = tripLegs(trip)
  if (!flights || !legs.length) return { arrive: null, depart: null }

  // Landing
  const first = legs[0]
  const inStay = stayOf(trip, 0)!
  const inPort = nearestAirport(first.destination)
  const land = toMin(flights.arrive)
  const inDrive = airportMinutes(inPort, inStay)
  const out = land + PASSPORTS
  const atStay = out + inDrive
  const early = atStay < ROOM_READY
  const arrive: ArrivalPlan = {
    dayId: first.days[0].id,
    rows: [
      { time: land, kind: 'plane', title: inPort ? T.flightPlan.k21(inPort.code) : T.flightPlan.k20, sub: flights.arriveNo ? T.flightPlan.k5(flights.arriveNo) : inPort ? inPort.city : T.flightPlan.k19, card: true },
      { time: land, kind: 'pass', title: T.flightPlan.k18, sub: T.flightPlan.k16(PASSPORTS), card: false },
      { time: out, kind: 'car', title: T.flightPlan.k17, sub: T.flightPlan.k16(inDrive), card: false },
      { time: atStay, kind: 'bed', title: `${early ? T.flightPlan.k15 : T.flightPlan.k14} · ${inStay.name}`, sub: early ? T.flightPlan.k13 : T.flightPlan.k12, card: true },
    ],
    startAt: atStay + (early ? 15 : 30) <= 21 * 60 ? atStay + (early ? 15 : 30) : null,
  }

  // Flying home
  const last = legs[legs.length - 1]
  const outStay = stayOf(trip, legs.length - 1)!
  const outPort = nearestAirport(last.destination)
  const takeoff = toMin(flights.depart)
  const outDrive = airportMinutes(outPort, outStay)
  const atAirport = takeoff - BEFORE_TAKEOFF
  const leave = atAirport - outDrive
  const bags = leave - 10
  const checkout = Math.min(CHECK_OUT, bags)
  const window: [number, number] | null = bags - 10 - (checkout + 15) >= 60 ? [checkout + 15, bags - 10] : null
  // No time between checking out and leaving: the morning before checking out, near where you sleep
  const morning: [number, number] | null = !window && checkout - 15 - MORNING >= 60 ? [MORNING, checkout - 15] : null
  const name = outStay.name
  const tail: FlightRow[] = [
    { time: leave, kind: 'car', title: T.flightPlan.k11, sub: T.flightPlan.k23(outDrive, leave < 0 ? T.flightPlan.k10 : ''), card: false },
    { time: atAirport, kind: 'pass', title: outPort ? T.flightPlan.k9(outPort.code) : T.flightPlan.k8, sub: T.flightPlan.k7, card: true },
    { time: takeoff, kind: 'plane', title: T.flightPlan.k6, sub: flights.departNo ? T.flightPlan.k5(flights.departNo) : outPort ? outPort.city : '', card: true },
  ]
  const depart: DeparturePlan = window
    ? {
        dayId: last.days[last.days.length - 1].id,
        before: [{ time: checkout, kind: 'bag', title: T.flightPlan.k2(name), sub: T.flightPlan.k4, card: true }],
        after: [{ time: bags, kind: 'bag', title: T.flightPlan.k3, sub: name, card: true }, ...tail],
        window,
      }
    : {
        dayId: last.days[last.days.length - 1].id,
        before: [],
        after: [{ time: checkout, kind: 'bag', title: T.flightPlan.k2(name), sub: T.flightPlan.k1, card: true }, ...tail],
        window: morning,
      }
  const flightDay = trip.days.findIndex((d) => d.id === depart.dayId)
  if (!window && !morning && leave >= 0 && leave <= EARLY_LEAVE && flightDay > 0)
    depart.early = { eveId: trip.days[flightDay - 1].id, takeoff, leave, drive: outDrive, flightNo: flights.departNo || undefined }
  return { arrive, depart }
}

export interface TransferPlan {
  rows: FlightRow[]
  /** When the day's places can start in the new city; null when you arrive too late */
  startAt: number | null
}

const CHECK_OUT_MOVE = 10 * 60

/**
 * Days you move to the next city (in a trip built around flights): check out in the morning, the trip there
 * by the chosen mode, check in. Keyed by the day's id.
 */
export function transferPlans(trip: Trip): Map<string, TransferPlan> {
  const out = new Map<string, TransferPlan>()
  if (!trip.brief?.flights) return out
  const legs = tripLegs(trip)
  legs.forEach((leg, i) => {
    if (i === 0) return
    const from = legs[i - 1].destination
    const to = leg.destination
    const mode = ((trip.brief?.transfers?.[i - 1] as TransferMode | undefined) || recommendedMode(from, to)) as TransferMode
    const option = transferOptions(from, to).find((o) => o.mode === mode)
    const ride = Math.round((option?.hours ?? 2) * 60)
    // Getting to the station and from it to the hotel; a flight adds airports
    const extra = mode === 'טיסה' ? 150 : mode === 'רכב' ? 0 : 60
    const leave = CHECK_OUT_MOVE + 15
    const arrive = Math.ceil((leave + ride + extra) / 5) * 5
    const before = stayOf(trip, i - 1)!
    const after = stayOf(trip, i)!
    const rows: FlightRow[] = [
      { time: CHECK_OUT_MOVE, kind: 'bag', title: T.flightPlan.k2(before.name), sub: '', card: true },
      { time: leave, kind: 'car', title: T.flightPlan.k24(tv(mode), to.name), sub: (mode === 'טיסה' ? T.flightPlan.k26 : T.flightPlan.k25)(hoursLabel(option?.hours ?? 2)), card: false },
      { time: arrive, kind: 'bed', title: `${T.flightPlan.k14} · ${after.name}`, sub: T.flightPlan.k12, card: true },
    ]
    out.set(leg.days[0].id, { rows, startAt: arrive + 30 <= 21 * 60 ? arrive + 30 : null })
  })
  return out
}
