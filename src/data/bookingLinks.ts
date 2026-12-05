import { nearestAirport } from './airports'
import { priceLevel, travelers } from './brief'
import { distanceKm } from './helpers'
import { lodgingNear, type LodgingPlace } from './lodging'
import type { Destination, StaySuggestion, TripBrief } from './types'
import { englishName } from '../i18n/localizeTrip'

/**
 * Booking help that needs no partner account: flight searches with the route, dates and travellers filled in,
 * a suggested place to stay in each city, and an estimated price per night until real prices are connected.
 */

const yymmdd = (iso: string) => iso.slice(2).replace(/-/g, '')

/** Google Flights and Skyscanner, from Tel Aviv to the first city and home from the last one */
export function flightLinks(b: TripBrief, outDate: string, backDate: string) {
  const first = b.legs[0]?.destination
  const last = b.legs[b.legs.length - 1]?.destination
  if (!first || !last || !outDate || !backDate) return null
  const to = nearestAirport(first)
  const from = nearestAirport(last)
  const people = travelers(b)
  const toName = to?.code ?? englishName(first.name)
  const fromName = from?.code ?? englishName(last.name)
  const sameAirport = to && from && to.code === from.code
  const q = sameAirport
    ? `Flights from TLV to ${toName} on ${outDate} through ${backDate}, ${people} passengers`
    : `Flights from TLV to ${toName} on ${outDate} and from ${fromName} to TLV on ${backDate}, ${people} passengers`
  const google = `https://www.google.com/travel/flights?q=${encodeURIComponent(q)}`
  const who = new URLSearchParams({ adultsv2: String(b.adults) })
  if (b.children.length) who.set('childrenv2', b.children.join('|'))
  const skyscanner =
    to && from
      ? sameAirport
        ? `https://www.skyscanner.net/transport/flights/tlv/${to.code.toLowerCase()}/${yymmdd(outDate)}/${yymmdd(backDate)}/?${who}`
        : `https://www.skyscanner.net/transport/d/tlv/${outDate}/${to.code.toLowerCase()}/${from.code.toLowerCase()}/${backDate}/tlv?${who}`
      : 'https://www.skyscanner.net/'
  return { google, skyscanner, toName, fromName, sameAirport: !!sameAirport }
}

const NIGHT = { budget: 380, comfort: 620, premium: 1100 } as const

/** An estimate, not a quote: the budget level's room price in that country (an apartment a little less) */
export function nightlyEstimate(b: TripBrief, dest: Destination, kind: 'hotel' | 'apartment') {
  const tier = b.tier === 'custom' ? 'comfort' : b.tier
  const n = NIGHT[tier] * priceLevel(dest) * Math.max(1, b.rooms) * (kind === 'apartment' ? 0.85 : 1)
  return Math.round(n / 10) * 10
}

const KINDS = { hotel: ['hotel', 'guest'], apartment: ['apartment'], any: ['hotel', 'guest', 'apartment'] } as const

/**
 * A well-rated place to stay near the recommended area, of the chosen type and suited to the budget level.
 * An apartment with no listed place nearby stays a suggested area (searched on Airbnb).
 */
export async function suggestStay(b: TripBrief, area: { lat: number; lng: number; label: string }): Promise<StaySuggestion> {
  const type = b.stayType ?? 'any'
  const tier = b.tier === 'custom' ? 'comfort' : b.tier
  let places: LodgingPlace[] = []
  try {
    places = await lodgingNear(area, 1200, undefined, undefined, false)
  } catch {
    places = []
  }
  const allowed: readonly string[] = KINDS[type]
  const good = places.filter((p) => p.google && allowed.includes(p.kind) && (p.google.rating ?? 0) >= 4.2 && (p.google.ratingCount ?? 0) >= 80)
  const score = (p: LodgingPlace) => {
    const g = p.google!
    const quality = (g.rating ?? 4) * Math.log10((g.ratingCount ?? 20) + 10)
    // A budget trip leans to guesthouses and apartments, a premium one to the best-rated hotels
    const fit = tier === 'budget' ? (p.kind === 'hotel' ? -0.6 : 0.4) : tier === 'premium' ? (p.kind === 'hotel' ? 0.5 : -0.3) + ((g.rating ?? 0) >= 4.6 ? 0.5 : 0) : 0
    return quality + fit - distanceKm(area, p) * 1.2
  }
  const best = good.sort((x, y) => score(y) - score(x))[0]
  if (!best) return { kind: type === 'hotel' ? 'hotel' : 'apartment', lat: area.lat, lng: area.lng, area: area.label }
  const g = best.google!
  return {
    kind: best.kind === 'apartment' ? 'apartment' : 'hotel',
    name: best.name,
    lat: best.lat,
    lng: best.lng,
    area: area.label,
    rating: g.rating,
    ratingCount: g.ratingCount,
    photo: g.photo,
    placeId: g.id,
  }
}
