import { isAirport } from './airports'
import { fromMin } from './helpers'

/**
 * Reads flight numbers, airports and times out of a pasted booking confirmation (an airline's email or
 * a booking site's summary). Nothing leaves the device: it only looks for patterns like
 * "LY 383  TLV 06:40 → FCO 10:05". The traveller checks the result before it's saved.
 */

export interface Segment {
  no: string
  from?: string
  to?: string
  /** Minutes since midnight, local time */
  dep?: number
  arr?: number
}

export interface ParsedFlights {
  segments: Segment[]
  /** The flight that lands in the first city, and the one that leaves the last */
  out?: Segment
  back?: Segment
}

const FLIGHT = /\b([A-Z]{2}|[A-Z]\d|\d[A-Z])\s?-?(\d{2,4})\b/g
const TIME = /\b([01]?\d|2[0-3]):([0-5]\d)\s*(am|pm|a\.m\.|p\.m\.)?/gi
const CODE = /\b[A-Z]{3}\b/g

function clock(h: string, m: string, ampm?: string) {
  let hours = Number(h)
  const a = ampm?.toLowerCase().replace(/\./g, '')
  if (a === 'pm' && hours < 12) hours += 12
  if (a === 'am' && hours === 12) hours = 0
  return hours * 60 + Number(m)
}

export function parseFlights(text: string, firstAirport?: string | null, lastAirport?: string | null): ParsedFlights {
  const src = text.replace(/[^\S\n]/g, ' ')
  // Each flight number starts a piece of text that runs until the next one
  const hits = [...src.matchAll(FLIGHT)].filter((m) => !/^\d+$/.test(m[1]) && Number(m[2]) > 0)
  const segments: Segment[] = []
  hits.forEach((m, i) => {
    const no = `${m[1]} ${Number(m[2])}`
    if (segments.some((s) => s.no === no)) return
    const piece = src.slice(m.index! + m[0].length, hits[i + 1]?.index ?? src.length)
    const codes = [...piece.matchAll(CODE)].map((c) => c[0]).filter(isAirport)
    const times = [...piece.matchAll(TIME)].map((t) => clock(t[1], t[2], t[3]))
    segments.push({ no, from: codes[0], to: codes[1], dep: times[0], arr: times[1] })
  })
  if (!segments.length) return { segments }
  const out = segments.find((s) => firstAirport && s.to === firstAirport) ?? segments.find((s) => s.from === 'TLV') ?? segments[0]
  const back =
    [...segments].reverse().find((s) => lastAirport && s.from === lastAirport) ??
    [...segments].reverse().find((s) => s.to === 'TLV') ??
    (segments.length > 1 ? segments[segments.length - 1] : undefined)
  return { segments, out, back: back === out ? undefined : back }
}

export const hhmm = (m?: number) => (m == null ? undefined : fromMin(m))
