import type { Trip } from './types'
import { T } from '../i18n'

export const mockTrip: Trip = {
  id: 'lisbon-porto',
  name: T.mockTrip.k49,
  destination: { id: 'lisbon', name: T.mockTrip.k23, country: T.mockTrip.k48, lat: 38.7223, lng: -9.1393, zoom: 12 },
  progress: { dayId: 'd2', stopId: 's5' },
  budget: {
    currency: 'EUR',
    categories: [
      { id: 'stay', label: T.mockTrip.k47, spent: 480, planned: 700 },
      { id: 'flights', label: T.mockTrip.k46, spent: 390, planned: 400 },
      { id: 'food', label: T.mockTrip.k45, spent: 210, planned: 450 },
      { id: 'transport', label: T.mockTrip.k44, spent: 70, planned: 150 },
      { id: 'tickets', label: T.mockTrip.k43, spent: 90, planned: 300 },
    ],
  },
  days: [
    {
      id: 'd1',
      date: '2026-11-26',
      city: T.mockTrip.k23,
      title: T.mockTrip.k42,
      stops: [
        { id: 's1', name: T.mockTrip.k41, area: T.mockTrip.k40, lat: 38.7075, lng: -9.1364, start: '10:00', end: '10:45', kind: 'heritage', transitToNext: { mode: 'walk', minutes: 20 } },
        { id: 's2', name: T.mockTrip.k39, area: T.mockTrip.k37, lat: 38.7139, lng: -9.1335, start: '11:15', end: '13:00', kind: 'heritage', heritage: true, transitToNext: { mode: 'walk', minutes: 8 } },
        { id: 's3', name: T.mockTrip.k38, area: T.mockTrip.k37, lat: 38.7118, lng: -9.1302, start: '13:15', end: '17:30', kind: 'view' },
      ],
      suggestions: [],
    },
    {
      id: 'd2',
      date: '2026-11-27',
      city: T.mockTrip.k23,
      title: T.mockTrip.k29,
      stops: [
        { id: 's4', name: T.mockTrip.k36, area: T.mockTrip.k29, lat: 38.6975, lng: -9.2032, start: '09:00', end: '09:45', kind: 'food', transitToNext: { mode: 'walk', minutes: 4 } },
        { id: 's5', name: T.mockTrip.k35, area: T.mockTrip.k29, lat: 38.6979, lng: -9.2068, start: '10:00', end: '11:30', kind: 'heritage', heritage: true, transitToNext: { mode: 'walk', minutes: 12 } },
        { id: 's6', name: T.mockTrip.k34, area: T.mockTrip.k29, lat: 38.6916, lng: -9.216, start: '11:45', end: '12:30', kind: 'heritage', heritage: true, needsBooking: true, note: T.mockTrip.k33, transitToNext: { mode: 'tram', minutes: 25, line: '15' } },
        { id: 's7', name: T.mockTrip.k32, area: T.mockTrip.k29, lat: 38.6957, lng: -9.195, start: '13:00', end: '14:30', kind: 'museum' },
      ],
      suggestions: [
        { id: 'g1', name: T.mockTrip.k31, area: T.mockTrip.k29, lat: 38.6935, lng: -9.2057, kind: 'heritage', travel: { mode: 'walk', minutes: 6 }, durationMin: 30 },
        { id: 'g2', name: T.mockTrip.k30, area: T.mockTrip.k29, lat: 38.6966, lng: -9.2027, kind: 'nature', travel: { mode: 'walk', minutes: 8 }, durationMin: 60 },
        { id: 'g3', name: T.mockTrip.k28, area: T.mockTrip.k27, lat: 38.7076, lng: -9.1979, kind: 'heritage', travel: { mode: 'bus', minutes: 15 }, durationMin: 90 },
        { id: 'g4', name: 'LX Factory', area: T.mockTrip.k18, lat: 38.7037, lng: -9.1785, kind: 'market', travel: { mode: 'tram', minutes: 15, line: '15' }, durationMin: 120 },
      ],
    },
    {
      id: 'd3',
      date: '2026-11-28',
      city: T.mockTrip.k23,
      title: T.mockTrip.k24,
      stops: [
        { id: 's8', name: T.mockTrip.k26, area: T.mockTrip.k24, lat: 38.7876, lng: -9.3906, start: '10:00', end: '12:30', kind: 'heritage', heritage: true, needsBooking: true, transitToNext: { mode: 'walk', minutes: 20 } },
        { id: 's9', name: T.mockTrip.k25, area: T.mockTrip.k24, lat: 38.7963, lng: -9.3961, start: '13:00', end: '16:30', kind: 'heritage', heritage: true },
      ],
      suggestions: [],
    },
    {
      id: 'd4',
      date: '2026-11-29',
      city: T.mockTrip.k23,
      title: T.mockTrip.k3,
      stops: [],
      suggestions: [
        { id: 'g5', name: T.mockTrip.k22, area: T.mockTrip.k21, lat: 38.7635, lng: -9.0937, kind: 'museum', travel: { mode: 'metro', minutes: 30 }, durationMin: 150 },
        { id: 'g6', name: T.mockTrip.k20, area: T.mockTrip.k19, lat: 38.7069, lng: -9.1459, kind: 'food', travel: { mode: 'metro', minutes: 15 }, durationMin: 60 },
        { id: 'g7', name: 'LX Factory', area: T.mockTrip.k18, lat: 38.7037, lng: -9.1785, kind: 'market', travel: { mode: 'tram', minutes: 20, line: '15' }, durationMin: 120 },
      ],
    },
    {
      id: 'd5',
      date: '2026-11-30',
      city: T.mockTrip.k4,
      title: T.mockTrip.k17,
      stops: [
        { id: 's10', name: T.mockTrip.k16, area: T.mockTrip.k1, lat: 41.1469, lng: -8.6149, start: '15:00', end: '15:45', kind: 'heritage', needsBooking: true, transitToNext: { mode: 'walk', minutes: 3 } },
        { id: 's11', name: T.mockTrip.k15, area: T.mockTrip.k1, lat: 41.1458, lng: -8.614, start: '16:00', end: '17:00', kind: 'view' },
      ],
      suggestions: [],
    },
    {
      id: 'd6',
      date: '2026-12-01',
      city: T.mockTrip.k4,
      title: T.mockTrip.k12,
      stops: [
        { id: 's12', name: T.mockTrip.k14, area: T.mockTrip.k12, lat: 41.1408, lng: -8.6131, start: '10:00', end: '12:00', kind: 'view', heritage: true, transitToNext: { mode: 'walk', minutes: 5 } },
        { id: 's13', name: T.mockTrip.k13, area: T.mockTrip.k12, lat: 41.1399, lng: -8.6094, start: '12:15', end: '13:00', kind: 'view' },
      ],
      suggestions: [
        { id: 'g8', name: T.mockTrip.k11, area: T.mockTrip.k10, lat: 41.1375, lng: -8.6129, kind: 'food', travel: { mode: 'walk', minutes: 10 }, durationMin: 90 },
        { id: 'g9', name: T.mockTrip.k2, area: T.mockTrip.k1, lat: 41.1493, lng: -8.6066, kind: 'market', travel: { mode: 'metro', minutes: 12 }, durationMin: 60 },
      ],
    },
    {
      id: 'd7',
      date: '2026-12-02',
      city: T.mockTrip.k4,
      title: T.mockTrip.k9,
      stops: [
        { id: 's14', name: T.mockTrip.k8, area: T.mockTrip.k7, lat: 41.1597, lng: -8.6598, start: '10:00', end: '13:00', kind: 'museum' },
      ],
      suggestions: [
        { id: 'g10', name: T.mockTrip.k6, area: T.mockTrip.k5, lat: 41.1757, lng: -8.6898, kind: 'nature', travel: { mode: 'bus', minutes: 20 }, durationMin: 120 },
      ],
    },
    {
      id: 'd8',
      date: '2026-12-03',
      city: T.mockTrip.k4,
      title: T.mockTrip.k3,
      stops: [],
      suggestions: [
        { id: 'g11', name: T.mockTrip.k2, area: T.mockTrip.k1, lat: 41.1493, lng: -8.6066, kind: 'market', travel: { mode: 'metro', minutes: 12 }, durationMin: 60 },
      ],
    },
  ],
}

