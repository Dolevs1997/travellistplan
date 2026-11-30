import type { Day } from './types'
import { T } from '../i18n'

export type RestaurantCity = 'lisbon' | 'sintra' | 'porto'

export interface Restaurant {
  id: string
  name: string
  /** Short Hebrew description of the food */
  cuisine: string
  area: string
}

/** Name used in the Google Maps search query */
export const CITY_QUERY: Record<RestaurantCity, string> = {
  lisbon: 'Lisbon',
  sintra: 'Sintra',
  porto: 'Porto',
}

export const CITY_LABEL: Record<RestaurantCity, string> = {
  lisbon: T.restaurants.k21,
  sintra: T.restaurants.k20,
  porto: T.restaurants.k19,
}

/**
 * Static list of well-known restaurants. No ratings or reviews are stored in the app;
 * each item links to Google Maps, where the reviews and photos live.
 * An in-app list sorted by live rating would need a Google Places API key.
 */
export const RESTAURANTS: Record<RestaurantCity, Restaurant[]> = {
  lisbon: [
    { id: 'r-ramiro', name: 'Cervejaria Ramiro', cuisine: T.restaurants.k18, area: T.restaurants.k17 },
    { id: 'r-flores', name: 'Taberna da Rua das Flores', cuisine: T.restaurants.k6, area: T.restaurants.k13 },
    { id: 'r-cevicheria', name: 'A Cevicheria', cuisine: T.restaurants.k16, area: T.restaurants.k15 },
    { id: 'r-belcanto', name: 'Belcanto', cuisine: T.restaurants.k14, area: T.restaurants.k13 },
  ],
  sintra: [
    { id: 'r-tascantiga', name: 'Tascantiga', cuisine: T.restaurants.k12, area: T.restaurants.k9 },
    { id: 'r-incomum', name: 'Incomum by Luís Santos', cuisine: T.restaurants.k11, area: T.restaurants.k9 },
    { id: 'r-piriquita', name: 'Piriquita', cuisine: T.restaurants.k10, area: T.restaurants.k9 },
  ],
  porto: [
    { id: 'r-guedes', name: 'Casa Guedes', cuisine: T.restaurants.k8, area: T.restaurants.k7 },
    { id: 'r-mercadores', name: 'Taberna dos Mercadores', cuisine: T.restaurants.k6, area: T.restaurants.k5 },
    { id: 'r-avillez', name: 'Cantinho do Avillez', cuisine: T.restaurants.k4, area: T.restaurants.k3 },
    { id: 'r-paparico', name: 'O Paparico', cuisine: T.restaurants.k2, area: T.restaurants.k1 },
  ],
}

/** The curated list's city for this day, or null when the day is somewhere else (no fallback to Lisbon) */
export function restaurantCityForDay(day: Day): RestaurantCity | null {
  if (day.title === 'סינטרה') return 'sintra'
  if (day.city === 'פורטו') return 'porto'
  if (day.city === 'ליסבון') return 'lisbon'
  return null
}

/** Google Maps restaurant search around a point (sorted/filterable by rating there) */
export const restaurantsNearUrl = (lat: number, lng: number) =>
  `https://www.google.com/maps/search/restaurants/@${lat.toFixed(5)},${lng.toFixed(5)},15z`

export const googleSearchUrl = (r: Restaurant, city: RestaurantCity) =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${r.name} ${CITY_QUERY[city]}`)}`

export const nearbyRestaurantsUrl = (lat: number, lng: number) =>
  `https://www.google.com/maps/search/restaurants/@${lat.toFixed(5)},${lng.toFixed(5)},16z`
