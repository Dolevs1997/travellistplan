import type { Destination, TripBrief } from './types'

/**
 * A city added to a country that's already in the trip shares that country's nights instead of making the
 * trip longer. The first city takes the country's place (and all its nights); the next ones take nights from
 * the city with the most. The cities keep the country (`inCountry`), so the wizard can show them together.
 */

type Leg = TripBrief['legs'][number]

/** A city inside that country (by country code when both have one, else by the country's name) */
export const isIn = (d: Destination, country: Destination) =>
  d.kind !== 'country' && (country.countryCode && d.countryCode ? country.countryCode === d.countryCode : d.country === country.name)

/** The country already in the trip that this destination belongs to, if any */
export function countryInTrip(legs: Leg[], d: Destination): Destination | null {
  for (const l of legs) {
    const country = l.destination.kind === 'country' ? l.destination : l.inCountry
    if (country && isIn(d, country)) return country
  }
  return null
}

export interface Added {
  legs: Leg[]
  transfers: string[]
  /** What happened, for the note: took a country's place, took nights from a city, or added a night */
  joined?: { country: Destination; replaced: boolean; from?: string; nights: number }
}

export function addDestination(legs: Leg[], transfers: string[], d: Destination, nights = 3): Added {
  const ci = legs.findIndex((l) => l.destination.kind === 'country' && isIn(d, l.destination))
  if (ci >= 0) {
    const country = legs[ci].destination
    const next = legs.map((l, k) => (k === ci ? { destination: d, nights: l.nights, inCountry: country } : l))
    return { legs: next, transfers, joined: { country, replaced: true, nights: legs[ci].nights } }
  }
  const group = legs.map((l, k) => (l.inCountry && isIn(d, l.inCountry) ? k : -1)).filter((k) => k >= 0)
  if (group.length) {
    const country = legs[group[0]].inCountry!
    const last = group[group.length - 1]
    const biggest = group.reduce((a, k) => (legs[k].nights > legs[a].nights ? k : a), group[0])
    const take = legs[biggest].nights > 1 ? Math.max(1, Math.floor(legs[biggest].nights / 3)) : 0
    const next = legs.map((l, k) => (k === biggest && take ? { ...l, nights: l.nights - take } : l))
    next.splice(last + 1, 0, { destination: d, nights: take || 1, inCountry: country })
    const nextTransfers = [...transfers.slice(0, last), '', ...transfers.slice(last)]
    return { legs: next, transfers: nextTransfers, joined: { country, replaced: false, from: take ? legs[biggest].destination.name : undefined, nights: take || 1 } }
  }
  return { legs: [...legs, { destination: d, nights }], transfers }
}

/** The city before and after it in the same country, to move a night to or from */
function neighbour(legs: Leg[], i: number) {
  const c = legs[i].inCountry
  if (!c) return -1
  if (legs[i + 1]?.inCountry?.id === c.id) return i + 1
  if (legs[i - 1]?.inCountry?.id === c.id) return i - 1
  return -1
}

/**
 * A city's nights inside its country: a night more comes from the city next to it, a night less goes to it,
 * so the country's nights stay the same. With no city to trade with, the trip gets longer or shorter.
 */
export function setCityNights(legs: Leg[], i: number, n: number): Leg[] {
  const j = neighbour(legs, i)
  const delta = n - legs[i].nights
  if (j < 0 || (delta > 0 && legs[j].nights <= 1)) return legs.map((l, k) => (k === i ? { ...l, nights: n } : l))
  return legs.map((l, k) => (k === i ? { ...l, nights: n } : k === j ? { ...l, nights: l.nights - delta } : l))
}

/** Removing a city gives its nights to the next city in its country; the last one gives the country back */
export function removeCity(legs: Leg[], i: number): Leg[] | null {
  const c = legs[i].inCountry
  if (!c) return null
  const j = neighbour(legs, i)
  if (j >= 0) return legs.flatMap((l, k) => (k === i ? [] : k === j ? [{ ...l, nights: l.nights + legs[i].nights }] : [l]))
  return legs.map((l, k) => (k === i ? { destination: c, nights: l.nights } : l))
}
