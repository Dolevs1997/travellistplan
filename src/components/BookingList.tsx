import { useState } from 'react'
import { ArrowLeftRight, BedDouble, Check, ExternalLink, Plane, Ticket, TrainFront } from 'lucide-react'
import { flightLinks, nightlyEstimate } from '../data/bookingLinks'
import { lodgingLinks, money, travelers } from '../data/brief'
import { tripLegs } from '../data/helpers'
import { bookingFor, googlePhoto } from '../data/lodging'
import { compareUrl, recommendedMode, transferOptions, type TransferMode } from '../data/transport'
import type { Trip } from '../data/types'
import { T, tv } from '../i18n'
import { href } from '../router'
import { useTrip } from '../state/TripStore'
import { cx } from './ui'

type Row = {
  key: string
  icon: typeof Plane
  title: string
  sub: string
  done: boolean
  toggle?: () => void
  link?: { label: string; url: string; outline?: boolean }
  stay?: { kind: 'hotel' | 'apartment'; photo?: string; rating?: number; count?: number; nightly: number; change: string }
}

/** What's left to book for a trip built around flights: flights, a place in each city, transfers and tickets */
export default function BookingList({ trip }: { trip: Trip }) {
  const { dispatch } = useTrip()
  const brief = trip.brief!
  const legs = tripLegs(trip)
  const booked = brief.booked ?? {}
  const mark = (key: string, on: boolean) => dispatch({ type: 'setBrief', brief: { ...brief, booked: { ...booked, [key]: on } } })
  const first = trip.days[0]?.date ?? ''
  const last = trip.days[trip.days.length - 1]?.date ?? ''
  const rows: Row[] = []

  const flights = flightLinks(brief, first, last)
  if (flights)
    rows.push({
      key: 'flights',
      icon: Plane,
      title: T.BookingList.k3,
      sub: T.BookingList.k4(flights.toName, flights.fromName, travelers(brief)),
      done: !!booked.flights,
      toggle: () => mark('flights', !booked.flights),
      link: { label: T.BookingList.k5, url: flights.google },
    })

  legs.forEach((leg, i) => {
    const checkIn = leg.days[0].date
    const checkOut = legs[i + 1]?.days[0].date ?? leg.days[leg.days.length - 1].date
    const nights = legs[i + 1] ? leg.days.length : leg.days.length - 1
    const lodging = trip.lodgings?.find((l) => l.checkIn === checkIn)
    const city = leg.destination
    if (lodging) {
      rows.push({
        key: `stay-${i}`,
        icon: BedDouble,
        title: lodging.name,
        sub: T.BookingList.k9(nights, city.name),
        done: true,
        toggle: () => dispatch({ type: 'removeExtra', list: 'lodgings', id: lodging.id }),
      })
      return
    }
    const s = brief.staySuggestions?.[i]
    if (!s) return
    const name = s.name ?? T.BookingList.k12(city.name)
    const url = s.kind === 'hotel' && s.name ? bookingFor(s.name, city.name, checkIn, checkOut, brief.adults, brief.rooms) : lodgingLinks(brief, city.name, checkIn, checkOut).find((l) => l.id === 'airbnb')!.url
    rows.push({
      key: `stay-${i}`,
      icon: BedDouble,
      title: name,
      sub: [T.BookingList.k9(nights, city.name), s.name ? s.area : T.BookingList.k24].filter(Boolean).join(' · '),
      done: false,
      toggle: () =>
        dispatch({
          type: 'addLodging',
          item: { id: `lodging-${Date.now().toString(36)}-${i}`, name, area: s.area, checkIn, checkOut, lat: s.lat, lng: s.lng, kind: s.kind === 'apartment' ? 'apartment' : 'hotel', placeId: s.placeId ? `g-${s.placeId}` : undefined },
        }),
      link: { label: s.kind === 'hotel' && s.name ? 'Booking' : 'Airbnb', url },
      stay: { kind: s.kind, photo: s.photo, rating: s.rating, count: s.ratingCount, nightly: nightlyEstimate(brief, city, s.kind), change: `/lodging/${i}` },
    })
  })

  legs.forEach((leg, i) => {
    if (i === 0) return
    const from = legs[i - 1].destination
    const mode = ((brief.transfers?.[i - 1] as TransferMode | undefined) || recommendedMode(from, leg.destination)) as TransferMode
    const option = transferOptions(from, leg.destination).find((o) => o.mode === mode)
    const key = `move-${i}`
    rows.push({
      key,
      icon: TrainFront,
      title: T.BookingList.k16(tv(mode), leg.destination.name),
      sub: leg.days[0].date.split('-').reverse().slice(0, 2).join('.'),
      done: !!booked[key] || !!brief.transferTickets?.[i - 1],
      toggle: () => mark(key, !booked[key]),
      link: { label: T.BookingList.k17, url: mode === 'טיסה' && option ? option.url : compareUrl(from, leg.destination), outline: true },
    })
  })

  const ticketed = trip.days.flatMap((d) => d.stops).filter((s) => s.needsBooking)
  if (ticketed.length) {
    const open = ticketed.filter((s) => !s.booked)
    rows.push({
      key: 'tickets',
      icon: Ticket,
      title: T.BookingList.k18,
      sub: open.length ? open.map((s) => s.name).slice(0, 4).join(', ') : T.BookingList.k19,
      done: open.length === 0,
      link: open.length ? { label: T.Timeline.k5, url: href(`/place/${open[0].id}`), outline: true } : undefined,
    })
  }

  if (!rows.length) return null
  const done = rows.filter((r) => r.done).length
  return (
    <section aria-labelledby="to-book" className="mx-4 flex flex-col rounded-[22px] border-[1.5px] border-accent bg-surface px-3.5 pt-3.5 pb-1">
      <div className="flex items-center justify-between gap-2">
        <h2 id="to-book" className="text-[17px] font-bold">
          {T.BookingList.k1}
        </h2>
        <span className="rounded-full bg-accent/12 px-2.5 py-1 text-xs font-bold text-accent">{T.BookingList.k2(done, rows.length)}</span>
      </div>
      <span className="my-2.5 block h-1.5 overflow-hidden rounded-full bg-raised" aria-hidden="true">
        <span className="block h-full bg-accent transition-[width] duration-300" style={{ width: `${(done / rows.length) * 100}%` }} />
      </span>
      <ul className="flex flex-col">
        {rows.map((r) => (
          <BookRow key={r.key} row={r} />
        ))}
      </ul>
      <p className="py-2 text-[11px] leading-relaxed text-muted">
        {T.BookingList.k20}
        {rows.some((r) => r.stay) ? ` ${T.BookingList.k21}` : ''}
      </p>
    </section>
  )
}

function BookRow({ row: r }: { row: Row }) {
  const [failed, setFailed] = useState(false)
  const Icon = r.icon
  const ext = r.link && /^https?:/.test(r.link.url)
  return (
    <li className="flex flex-col gap-2 border-t border-border py-2.5">
      <div className="flex items-center gap-2.5">
        {r.toggle ? (
          <button
            type="button"
            aria-pressed={r.done}
            aria-label={r.done ? T.BookingList.k15(r.title) : T.BookingList.k14(r.title)}
            onClick={r.toggle}
            className={cx('flex size-7 shrink-0 items-center justify-center rounded-full', r.done ? 'bg-accent text-on-accent' : 'border-[1.5px] border-border-strong text-transparent hover:text-muted')}
          >
            <Check size={15} strokeWidth={3} aria-hidden="true" />
          </button>
        ) : (
          <span className={cx('flex size-7 shrink-0 items-center justify-center rounded-full', r.done ? 'bg-accent text-on-accent' : 'border-[1.5px] border-border-strong text-transparent')} aria-hidden="true">
            <Check size={15} strokeWidth={3} />
          </span>
        )}
        {r.stay?.photo && !failed ? (
          <img src={googlePhoto(r.stay.photo, 200)} alt="" onError={() => setFailed(true)} className="size-12 shrink-0 rounded-xl object-cover" />
        ) : (
          <span className={cx('flex size-9 shrink-0 items-center justify-center rounded-[11px]', r.stay ? 'bg-accent-2/12 text-accent-2' : 'bg-accent/12 text-accent')}>
            <Icon size={18} aria-hidden="true" />
          </span>
        )}
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="flex min-w-0 items-center gap-1.5">
            {r.stay && <span className="shrink-0 rounded-full bg-raised px-1.5 py-px text-[11px] font-semibold text-muted">{r.stay.kind === 'hotel' ? T.BookingList.k10 : T.BookingList.k11}</span>}
            <bdi className={cx('truncate text-sm font-semibold', r.done && 'text-muted line-through decoration-1')}>{r.title}</bdi>
          </span>
          <span className="truncate text-xs text-muted">
            {r.stay?.rating ? (
              <>
                <b className="text-text">★ {r.stay.rating.toFixed(1)}</b>
                {r.stay.count ? ` (${r.stay.count.toLocaleString('en-US')})` : ''} ·{' '}
              </>
            ) : null}
            <bdi>{r.sub}</bdi>
          </span>
          {r.stay && <span className="text-xs text-muted">{T.BookingList.k8(money(r.stay.nightly))}</span>}
        </span>
        {r.link && !r.stay && !r.done && (
          <a
            href={r.link.url}
            {...(ext ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
            className={cx('flex h-9 shrink-0 items-center gap-1 rounded-[10px] px-2.5 text-[13px] font-semibold', r.link.outline ? 'border-[1.5px] border-accent text-accent' : 'bg-accent text-on-accent')}
          >
            {r.link.label}
            {ext && <ExternalLink size={13} aria-hidden="true" />}
          </a>
        )}
      </div>
      {r.stay && !r.done && (
        <div className="flex items-center gap-1.5 ps-[38px]">
          <span className="rounded-full bg-accent-2/12 px-2 py-0.5 text-[11px] font-bold text-accent-2">{T.BookingList.k6}</span>
          <span className="flex-1" />
          <a href={href(r.stay.change)} className="flex h-9 items-center gap-1 rounded-[10px] border-[1.5px] border-accent px-2.5 text-[13px] font-semibold text-accent">
            <ArrowLeftRight size={13} aria-hidden="true" />
            {T.BookingList.k7}
          </a>
          {r.link && (
            <a href={r.link.url} target="_blank" rel="noopener noreferrer" className="flex h-9 items-center gap-1 rounded-[10px] bg-accent px-2.5 text-[13px] font-semibold text-on-accent">
              {r.link.label}
              <ExternalLink size={13} aria-hidden="true" />
            </a>
          )}
        </div>
      )}
    </li>
  )
}
