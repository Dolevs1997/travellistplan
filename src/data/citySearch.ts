import type { Destination } from './types'
import { T } from '../i18n'

/**
 * World-wide city search via the Open-Meteo geocoding API (free, no key, non-commercial use).
 * Only the typed query is sent. Names come back in Hebrew where the data has them.
 */
const ENDPOINT = 'https://geocoding-api.open-meteo.com/v1/search'

interface GeoResult {
  id: number
  name: string
  latitude: number
  longitude: number
  feature_code?: string
  country?: string
  country_code?: string
  admin1?: string
  population?: number
}

export interface CityHit extends Destination {
  /** Region/state, shown under the name to tell same-named places apart */
  admin?: string
}

/** GeoNames feature codes kept besides populated places: islands, island groups, regions */
const AREA_CODES = new Set(['ISL', 'ISLS', 'ADM1', 'ADM2', 'RGN', 'PEN', 'AREA', 'PCLI', 'PCLD', 'PCLS', 'PCLF', 'PCL'])
const COUNTRY_CODES = new Set(['PCLI', 'PCLD', 'PCLS', 'PCLF', 'PCL'])

/** Shown under the name so an island or region isn't mistaken for a town */
const KIND_LABEL: Record<string, string> = { PCLI: T.citySearch.k6, PCLD: T.citySearch.k6, PCLS: T.citySearch.k6, PCLF: T.citySearch.k6, PCL: T.citySearch.k6, ISL: T.citySearch.k5, ISLS: T.citySearch.k4, ADM1: T.citySearch.k3, ADM2: T.citySearch.k3, RGN: T.citySearch.k1, PEN: T.citySearch.k2, AREA: T.citySearch.k1 }

const isPlace =(code?: string) => !code || code.startsWith('PPL') || AREA_CODES.has(code)

function zoomFor(code: string | undefined, population = 0) {
  if (code && COUNTRY_CODES.has(code)) return 5
  if (code === 'ISLS' || code === 'ADM1' || code === 'RGN' || code === 'AREA') return 7
  if (code === 'ISL' || code === 'PEN') return population > 500_000 ? 7.2 : 9.5
  if (code === 'ADM2') return 9
  return population > 1_000_000 ? 11 : population > 200_000 ? 12 : 13
}

export async function searchCities(query: string, signal?: AbortSignal, countryCode?: string): Promise<CityHit[]> {
  const only = countryCode ? `&countryCode=${countryCode}` : ''
  const url = `${ENDPOINT}?name=${encodeURIComponent(query)}&count=${countryCode ? 20 : 12}&language=he&format=json${only}`
  const res = await fetch(url, { signal })
  if (!res.ok) throw new Error(`city search failed: ${res.status}`)
  const data = (await res.json()) as { results?: GeoResult[] }
  return (data.results ?? [])
    .filter((r) => isPlace(r.feature_code)) // cities, towns, islands and regions; not parks, mountains etc.
    .sort((a, b) => (b.population ?? 0) - (a.population ?? 0))
    .map((r) => ({
      id: `geo-${r.id}`,
      name: r.name,
      country: r.country ?? '',
      admin: KIND_LABEL[r.feature_code ?? ''] ?? (r.admin1 && r.admin1 !== r.name ? r.admin1 : undefined),
      lat: r.latitude,
      lng: r.longitude,
      zoom: zoomFor(r.feature_code, r.population),
      ...(r.feature_code && COUNTRY_CODES.has(r.feature_code) ? { kind: 'country' as const, country: r.name, countryCode: r.country_code } : {}),
    }))
}
