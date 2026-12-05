import type { Destination, Trip } from '../data/types'
import { en } from './en'
import { he } from './he'
import { T } from '.'

/**
 * Trips keep the names they were created with. Names the app itself wrote – built-in destinations and countries,
 * the sample trip, budget categories, "near …" areas – are shown in the current language when a trip loads.
 */

const NAMESPACES = ['destinations', 'mockTrip', 'restaurants'] as const
type Strings = Record<string, string>

const inCurrent = new Map<string, string>()
for (const ns of NAMESPACES) {
  const cur = T[ns] as unknown as Strings
  const h = he[ns] as unknown as Strings
  const e = en[ns] as unknown as Strings
  for (const key of Object.keys(cur)) {
    inCurrent.set(h[key], cur[key])
    inCurrent.set(e[key], cur[key])
  }
}

const tx = (s: string) => inCurrent.get(s) ?? s

/** A built-in destination's English name, for sites that search in English (Booking, Airbnb, Rome2Rio) */
const toEnglish = new Map(Object.keys(he.destinations).map((k) => [(he.destinations as unknown as Strings)[k], (en.destinations as unknown as Strings)[k]]))
export const englishName = (s: string) => toEnglish.get(s) ?? s

const dest = <D extends Destination | null | undefined>(d: D): D => (d ? { ...d, name: tx(d.name), country: tx(d.country) } : d)

/** "ליד X" / "Near X" in the current language */
const near = (label: string) => {
  const m = label.match(/^(ליד |Near )(.+)$/)
  return m ? T.autoBuild.k1(tx(m[2])) : tx(label)
}

export function localizeTrip(trip: Trip, categoryLabels: Record<string, string>): Trip {
  return {
    ...trip,
    name: tx(trip.name),
    destination: dest(trip.destination),
    days: trip.days.map((d) => ({
      ...d,
      city: tx(d.city),
      title: tx(d.title),
      destination: dest(d.destination),
      stops: d.stops.map((s) => ({ ...s, name: tx(s.name), area: tx(s.area) })),
    })),
    brief: trip.brief && {
      ...trip.brief,
      legs: trip.brief.legs.map((l) => ({ ...l, destination: dest(l.destination) })),
      visits: trip.brief.visits?.map((v) => ({ ...v, destination: dest(v.destination) })),
      stays: trip.brief.stays?.map((s) => (s ? { ...s, label: near(s.label) } : s)),
    },
    budget: trip.budget && { ...trip.budget, categories: trip.budget.categories.map((c) => ({ ...c, label: categoryLabels[c.id] ?? tx(c.label) })) },
  }
}
