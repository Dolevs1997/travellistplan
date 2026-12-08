import { distanceKm } from './helpers'

/**
 * Main airports for trips from Israel, to time the first and last day of a trip.
 * Coordinates are approximate (to the terminal area): enough to estimate the drive.
 */
export interface Airport {
  code: string
  city: string
  lat: number
  lng: number
}

const LIST: [string, string, number, number][] = [
  ['LIS', 'Lisbon', 38.7742, -9.1342], ['OPO', 'Porto', 41.2481, -8.6814], ['FAO', 'Faro', 37.0144, -7.9659],
  ['MAD', 'Madrid', 40.4936, -3.5668], ['BCN', 'Barcelona', 41.2971, 2.0785], ['AGP', 'Málaga', 36.6749, -4.4991],
  ['SVQ', 'Seville', 37.418, -5.8931], ['VLC', 'Valencia', 39.4893, -0.4816], ['PMI', 'Palma', 39.5517, 2.7388],
  ['IBZ', 'Ibiza', 38.8729, 1.3731], ['TFS', 'Tenerife', 28.0445, -16.5725], ['LPA', 'Gran Canaria', 27.9319, -15.3866],
  ['CDG', 'Paris', 49.0097, 2.5479], ['NCE', 'Nice', 43.6584, 7.2159], ['MRS', 'Marseille', 43.4393, 5.2214],
  ['LYS', 'Lyon', 45.7256, 5.0811], ['BOD', 'Bordeaux', 44.8283, -0.7156], ['TLS', 'Toulouse', 43.6291, 1.3638],
  ['LHR', 'London', 51.47, -0.4543], ['MAN', 'Manchester', 53.3537, -2.275], ['EDI', 'Edinburgh', 55.95, -3.3725],
  ['DUB', 'Dublin', 53.4264, -6.2499], ['AMS', 'Amsterdam', 52.3105, 4.7683], ['BRU', 'Brussels', 50.901, 4.4844],
  ['FRA', 'Frankfurt', 50.0379, 8.5622], ['MUC', 'Munich', 48.3537, 11.775], ['BER', 'Berlin', 52.3667, 13.5033],
  ['HAM', 'Hamburg', 53.6304, 9.9882], ['DUS', 'Düsseldorf', 51.2895, 6.7668], ['ZRH', 'Zurich', 47.4582, 8.5555],
  ['GVA', 'Geneva', 46.2381, 6.109], ['BSL', 'Basel', 47.59, 7.529], ['VIE', 'Vienna', 48.1103, 16.5697],
  ['SZG', 'Salzburg', 47.7933, 13.0043], ['INN', 'Innsbruck', 47.2602, 11.344], ['PRG', 'Prague', 50.1008, 14.26],
  ['BUD', 'Budapest', 47.4369, 19.2556], ['WAW', 'Warsaw', 52.1657, 20.9671], ['KRK', 'Kraków', 50.0777, 19.7848],
  ['FCO', 'Rome', 41.8003, 12.2389], ['MXP', 'Milan', 45.63, 8.7231], ['LIN', 'Milan Linate', 45.4451, 9.2767],
  ['BGY', 'Bergamo', 45.6739, 9.7042], ['VCE', 'Venice', 45.5053, 12.3519], ['VRN', 'Verona', 45.3957, 10.8885],
  ['TRN', 'Turin', 45.2008, 7.6496], ['GOA', 'Genoa', 44.4133, 8.8375], ['BLQ', 'Bologna', 44.5354, 11.2887],
  ['FLR', 'Florence', 43.81, 11.2051], ['PSA', 'Pisa', 43.6839, 10.3927], ['NAP', 'Naples', 40.886, 14.2908],
  ['BRI', 'Bari', 41.1389, 16.7606], ['BDS', 'Brindisi', 40.6576, 17.947], ['CTA', 'Catania', 37.4668, 15.0664],
  ['PMO', 'Palermo', 38.1824, 13.1], ['OLB', 'Olbia', 40.8987, 9.5176], ['CAG', 'Cagliari', 39.2515, 9.0543],
  ['MLA', 'Malta', 35.8575, 14.4775], ['ATH', 'Athens', 37.9364, 23.9445], ['SKG', 'Thessaloniki', 40.5197, 22.9709],
  ['HER', 'Heraklion', 35.3397, 25.1803], ['CHQ', 'Chania', 35.5317, 24.1497], ['RHO', 'Rhodes', 36.4054, 28.0862],
  ['JTR', 'Santorini', 36.3992, 25.4793], ['JMK', 'Mykonos', 37.4351, 25.3481], ['CFU', 'Corfu', 39.6019, 19.9117],
  ['LCA', 'Larnaca', 34.8751, 33.6249], ['PFO', 'Paphos', 34.718, 32.4857], ['IST', 'Istanbul', 41.2753, 28.7519],
  ['SAW', 'Istanbul Sabiha', 40.8986, 29.3092], ['AYT', 'Antalya', 36.8987, 30.8005], ['DBV', 'Dubrovnik', 42.5614, 18.2682],
  ['SPU', 'Split', 43.5389, 16.298], ['ZAG', 'Zagreb', 45.7429, 16.0688], ['LJU', 'Ljubljana', 46.2237, 14.4576],
  ['TIV', 'Tivat', 42.4047, 18.7233], ['TIA', 'Tirana', 41.4147, 19.7206], ['BEG', 'Belgrade', 44.8184, 20.3091],
  ['SKP', 'Skopje', 41.9616, 21.6214], ['OTP', 'Bucharest', 44.5711, 26.085], ['SOF', 'Sofia', 42.6967, 23.4114],
  ['TBS', 'Tbilisi', 41.6692, 44.9547], ['BUS', 'Batumi', 41.6103, 41.5997], ['EVN', 'Yerevan', 40.1473, 44.3959],
  ['GYD', 'Baku', 40.4675, 50.0467], ['CPH', 'Copenhagen', 55.618, 12.656], ['ARN', 'Stockholm', 59.6498, 17.9238],
  ['OSL', 'Oslo', 60.1976, 11.1004], ['HEL', 'Helsinki', 60.3172, 24.9633], ['KEF', 'Reykjavík', 63.985, -22.6056],
  ['TLL', 'Tallinn', 59.4133, 24.8328], ['RIX', 'Riga', 56.9236, 23.9711], ['VNO', 'Vilnius', 54.6341, 25.2858],
  ['RAK', 'Marrakesh', 31.6069, -8.0363], ['DXB', 'Dubai', 25.2532, 55.3657], ['AUH', 'Abu Dhabi', 24.433, 54.6511],
  ['BKK', 'Bangkok', 13.69, 100.7501], ['HKT', 'Phuket', 8.1132, 98.3169], ['USM', 'Koh Samui', 9.5478, 100.0623],
  ['CNX', 'Chiang Mai', 18.7668, 98.9626], ['DEL', 'Delhi', 28.5562, 77.1], ['BOM', 'Mumbai', 19.0896, 72.8656],
  ['GOI', 'Goa', 15.3808, 73.8314], ['SIN', 'Singapore', 1.3644, 103.9915], ['HKG', 'Hong Kong', 22.308, 113.9185],
  ['NRT', 'Tokyo', 35.772, 140.3929], ['HND', 'Tokyo Haneda', 35.5494, 139.7798], ['KIX', 'Osaka', 34.4347, 135.244],
  ['JFK', 'New York', 40.6413, -73.7781], ['EWR', 'Newark', 40.6895, -74.1745], ['LAX', 'Los Angeles', 33.9416, -118.4085],
  ['SFO', 'San Francisco', 37.6213, -122.379], ['MIA', 'Miami', 25.7959, -80.287], ['MCO', 'Orlando', 28.4312, -81.3081],
  ['LAS', 'Las Vegas', 36.084, -115.1537], ['YYZ', 'Toronto', 43.6777, -79.6248],
]

const AIRPORTS: Airport[] = LIST.map(([code, city, lat, lng]) => ({ code, city, lat, lng }))

/** A known airport code (Tel Aviv included), to tell airports from other three capital letters */
export const isAirport = (code: string) => code === 'TLV' || AIRPORTS.some((x) => x.code === code)

/** The closest listed airport, if one is within reach (about two hours' drive) */
export function nearestAirport(p: { lat: number; lng: number }): Airport | null {
  let best: { a: Airport; km: number } | null = null
  for (const a of AIRPORTS) {
    const km = distanceKm(p, a)
    if (!best || km < best.km) best = { a, km }
  }
  return best && best.km <= 160 ? best.a : null
}

/** Taxi time between an airport and a place in town (minutes, rounded to 5) */
export function airportMinutes(airport: { lat: number; lng: number } | null, to: { lat: number; lng: number }) {
  if (!airport) return 45
  const road = distanceKm(airport, to) * 1.25
  return Math.ceil((15 + road * 1.3) / 5) * 5
}
