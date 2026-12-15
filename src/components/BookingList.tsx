import { useState } from 'react'
import { ArrowLeftRight, BedDouble, CarFront, Check, ExternalLink, Pencil, Plane, Ticket, TrainFront, Wallet } from 'lucide-react'
import { flightLinks, nightlyEstimate } from '../data/bookingLinks'
import { lodgingLinks, travelers } from '../data/brief'
import { ILS_PER_EUR, money, savedCurrency, todayIso } from '../data/budget'
import { estimateFlight } from '../data/flightEstimate'
import { shortDate, tripLegs } from '../data/helpers'
import { bookingFor, googlePhoto } from '../data/lodging'
import { RENTAL_COMPANIES, compareUrl, recommendedMode, rentalPerDay, transferOptions, type TransferMode } from '../data/transport'
import type { Expense, Lodging, Trip } from '../data/types'
import { cityModeOf } from '../screens/EditTrip'
import { T, tv } from '../i18n'
import { href } from '../router'
import { useTrip } from '../state/TripStore'
import BookedSheet, { type BookedInput } from './BookedSheet'
import { markFlightSearch } from '../data/flightReturn'
import { cx } from './ui'

type Category = 'flights' | 'stay' | 'transport'

type Row = {
  key: string
  icon: typeof Plane
  title: string
  sub: string
  done: boolean
  /** Euros, for what isn't booked yet */
  estimate?: number
  /** Paid for it: the expense in the budget */
  paid?: Expense
  /** Marking it booked asks for the price (tickets are marked on each place) */
  book?: { category: Category; what: string; sub: string; lodging?: Lodging; stay?: { checkIn: string; checkOut: string; lat?: number; lng?: number; name?: string; area?: string; kind: 'hotel' | 'apartment'; placeId?: string } }
  link?: { label: string; url: string; button?: boolean }
  stay?: { kind: 'hotel' | 'apartment'; photo?: string; rating?: number; count?: number; nightly: number; change: string }
}

const days = (a: string, b: string) => Math.max(1, Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000))

/** What's left to book for a trip built around flights: flights, a place in each city, transfers, a rental car and tickets, with prices */
export default function BookingList({ trip }: { trip: Trip }) {
  const { dispatch } = useTrip()
  const [open, setOpen] = useState<Row | null>(null)
  const cur = savedCurrency()
  const m = (eur: number) => money(eur, cur)
  const brief = trip.brief!
  const legs = tripLegs(trip)
  const booked = brief.booked ?? {}
  const expenses = trip.expenses ?? []
  const paidFor = (key: string) => expenses.find((e) => e.bookingKey === key)
  const people = travelers(brief)
  const first = trip.days[0]?.date ?? ''
  const last = trip.days[trip.days.length - 1]?.date ?? ''
  const rows: Row[] = []

  const flights = flightLinks(brief, first, last)
  if (flights) {
    const f = brief.flights
    const numbers = [f?.arriveNo, f?.departNo].filter(Boolean)
    const perPerson = brief.flightPerPerson ?? estimateFlight(legs[0].destination, first, todayIso())
    const sub = numbers.length ? `${numbers.join(' · ')} · ${T.BookingList.k44(people)}` : T.BookingList.k4(flights.toName, flights.fromName, people)
    rows.push({
      key: 'flights',
      icon: Plane,
      title: T.BookingList.k3,
      sub,
      done: !!booked.flights || !!brief.flightsBooked,
      estimate: (perPerson * people) / ILS_PER_EUR,
      paid: paidFor('flights'),
      book: { category: 'flights', what: T.BookingList.k3, sub },
      link: { label: T.BookingList.k5, url: flights.google },
    })
  }

  legs.forEach((leg, i) => {
    const checkIn = leg.days[0].date
    const checkOut = legs[i + 1]?.days[0].date ?? leg.days[leg.days.length - 1].date
    const nights = legs[i + 1] ? leg.days.length : leg.days.length - 1
    const lodging = trip.lodgings?.find((l) => l.checkIn === checkIn)
    const city = leg.destination
    const key = `stay-${i}`
    const nightsText = T.BookingList.k9(nights, city.name)
    if (lodging) {
      const sub = [nightsText, lodging.note].filter(Boolean).join(' · ')
      rows.push({
        key,
        icon: BedDouble,
        title: lodging.name,
        sub,
        done: true,
        paid: paidFor(key) ?? expenses.find((e) => e.prepaid && e.categoryId === 'stay' && e.title === lodging.name),
        book: { category: 'stay', what: lodging.name, sub: `${nightsText} · ${shortDate(checkIn)}–${shortDate(checkOut)}`, lodging },
      })
      return
    }
    const s = brief.staySuggestions?.[i]
    if (!s) return
    const name = s.name ?? T.BookingList.k12(city.name)
    const url = s.kind === 'hotel' && s.name ? bookingFor(s.name, city.name, checkIn, checkOut, brief.adults, brief.rooms) : lodgingLinks(brief, city.name, checkIn, checkOut).find((l) => l.id === 'airbnb')!.url
    const nightly = nightlyEstimate(brief, city, s.kind)
    rows.push({
      key,
      icon: BedDouble,
      title: name,
      sub: [nightsText, s.name ? s.area : T.BookingList.k24].filter(Boolean).join(' · '),
      done: false,
      estimate: (nightly * Math.max(1, nights)) / ILS_PER_EUR,
      book: {
        category: 'stay',
        what: name,
        sub: `${nightsText} · ${shortDate(checkIn)}–${shortDate(checkOut)}`,
        stay: { checkIn, checkOut, lat: s.lat, lng: s.lng, name: s.name, area: s.area, kind: s.kind, placeId: s.placeId },
      },
      link: { label: s.kind === 'hotel' && s.name ? 'Booking' : 'Airbnb', url },
      stay: { kind: s.kind, photo: s.photo, rating: s.rating, count: s.ratingCount, nightly, change: `/lodging/${i}` },
    })
  })

  legs.forEach((leg, i) => {
    if (i === 0) return
    const from = legs[i - 1].destination
    const mode = ((brief.transfers?.[i - 1] as TransferMode | undefined) || recommendedMode(from, leg.destination)) as TransferMode
    const option = transferOptions(from, leg.destination).find((o) => o.mode === mode)
    const key = `move-${i}`
    const title = T.BookingList.k16(tv(mode), leg.destination.name)
    const sub = `${shortDate(leg.days[0].date)} · ${T.BookingList.k44(people)}`
    rows.push({
      key,
      icon: TrainFront,
      title,
      sub,
      done: !!booked[key] || !!brief.transferTickets?.[i - 1],
      estimate: option && option.high > 0 ? ((option.low + option.high) / 2) * (option.perCar ? 1 : people) : undefined,
      paid: paidFor(key),
      book: { category: 'transport', what: title, sub },
      link: { label: T.BookingList.k17, url: mode === 'טיסה' && option ? option.url : compareUrl(from, leg.destination) },
    })
  })

  // A rental car where you get around by car, or where one was chosen
  legs.forEach((leg, i) => {
    // Choices are kept by the wizard's destination (the days may carry a copy with another id)
    const dest = brief.legs[i]?.destination ?? leg.destination
    const rental = brief.rentals?.[dest.id]
    if (!rental && cityModeOf(brief, dest.id) !== 'רכב') return
    const key = `car-${dest.id}`
    const company = RENTAL_COMPANIES.find((c) => c.name === rental?.company) ?? RENTAL_COMPANIES[1]
    const n = days(leg.days[0].date, leg.days[leg.days.length - 1].date)
    const perDay = rentalPerDay(dest, company, { automatic: true, family: people > 4, fullInsurance: false, freeCancel: false })
    const title = T.BookingList.k39(dest.name)
    const sub = T.BookingList.k40(rental?.company ?? T.BookingList.k49, n, m(perDay))
    rows.push({
      key,
      icon: CarFront,
      title,
      sub,
      done: !!booked[key],
      estimate: perDay * n,
      paid: paidFor(key),
      book: { category: 'transport', what: title, sub },
      link: rental ? { label: T.BookingList.k41, url: href(`/rental/${dest.id}`) } : { label: T.BookingList.k41, url: href(`/rental/${dest.id}`), button: true },
    })
  })

  const ticketed = trip.days.flatMap((d) => d.stops).filter((s) => s.needsBooking)
  if (ticketed.length) {
    const left = ticketed.filter((s) => !s.booked)
    rows.push({
      key: 'tickets',
      icon: Ticket,
      title: T.BookingList.k18,
      sub: left.length ? left.map((s) => s.name).slice(0, 4).join(', ') : T.BookingList.k19,
      done: left.length === 0,
      link: left.length ? { label: T.Timeline.k5, url: href(`/place/${left[0].id}`), button: true } : undefined,
    })
  }

  if (!rows.length) return null
  const done = rows.filter((r) => r.done).length
  const inBudget = rows.reduce((a, r) => a + (r.paid?.amount ?? 0), 0)
  const stillEstimated = rows.filter((r) => !r.done).reduce((a, r) => a + (r.estimate ?? 0), 0)
  const catLabel = (id: Category) => trip.budget.categories.find((c) => c.id === id)?.label ?? ''

  const setBooked = (key: string, on: boolean, extra: Partial<NonNullable<Trip['brief']>> = {}) =>
    dispatch({ type: 'setBrief', brief: { ...brief, ...extra, booked: { ...booked, [key]: on } } })

  const save = (r: Row, v: BookedInput) => {
    const b = r.book!
    const expense = { title: v.name, categoryId: b.category, amount: v.amount, prepaid: true, bookingKey: r.key, ref: v.ref }
    if (r.paid) dispatch({ type: 'updateExpense', id: r.paid.id, patch: expense })
    else dispatch({ type: 'addExpense', expense: { ...expense, id: `x-${Date.now().toString(36)}`, createdAt: Date.now() } })
    if (b.lodging) dispatch({ type: 'updateLodging', id: b.lodging.id, patch: { name: v.name, note: v.ref ?? b.lodging.note, area: v.address ?? b.lodging.area } })
    else if (b.stay) {
      const s = b.stay
      // The suggested place keeps its spot on the map; another name is somewhere we don't know yet
      const same = !!s.name && s.name === v.name
      dispatch({
        type: 'addLodging',
        item: {
          id: `lodging-${Date.now().toString(36)}-${r.key}`,
          name: v.name,
          area: v.address ?? s.area,
          checkIn: s.checkIn,
          checkOut: s.checkOut,
          kind: s.kind === 'apartment' ? 'apartment' : 'hotel',
          note: v.ref,
          ...(same || !s.name ? { lat: s.lat, lng: s.lng } : {}),
          ...(same && s.placeId ? { placeId: `g-${s.placeId}` } : {}),
        },
      })
    } else setBooked(r.key, true, r.key === 'flights' ? { flightsBooked: true } : {})
    setOpen(null)
  }

  const unmark = (r: Row) => {
    for (const e of expenses.filter((x) => x.bookingKey === r.key || x === r.paid)) dispatch({ type: 'removeExpense', id: e.id })
    if (r.book?.lodging) dispatch({ type: 'removeExtra', list: 'lodgings', id: r.book.lodging.id })
    else setBooked(r.key, false, r.key === 'flights' ? { flightsBooked: false } : {})
    setOpen(null)
  }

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
          <BookRow key={r.key} row={r} m={m} onBook={() => setOpen(r)} onUnmark={() => unmark(r)} />
        ))}
      </ul>
      {(inBudget > 0 || stillEstimated > 0) && (
        <a href={href('/budget')} className="mt-1 mb-2 flex items-center gap-2.5 rounded-2xl bg-text px-3 py-2.5 text-bg">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-[11px] bg-white/12" aria-hidden="true">
            <Wallet size={18} />
          </span>
          <span className="flex min-w-0 flex-1 flex-col gap-px">
            {inBudget > 0 && <b className="text-sm">{T.BookingList.k27(m(inBudget))}</b>}
            {stillEstimated > 0 && <span className={inBudget > 0 ? 'text-xs opacity-75' : 'text-sm font-bold'}>{T.BookingList.k28(m(stillEstimated))}</span>}
          </span>
          <span className="shrink-0 text-[13px] font-semibold">{T.BookingList.k29}</span>
        </a>
      )}
      <p className="pb-2 text-[11px] leading-relaxed text-muted">
        {T.BookingList.k30}
        {rows.some((r) => r.estimate && !r.done) ? ` ${T.BookingList.k21}` : ''}
      </p>
      {open?.book && (
        <BookedSheet
          what={open.book.what}
          sub={open.book.sub}
          name={open.paid?.title ?? open.book.lodging?.name ?? open.book.stay?.name ?? open.book.what}
          amount={open.paid?.amount}
          estimate={open.estimate}
          category={catLabel(open.book.category)}
          bookingRef={open.paid?.ref ?? open.book.lodging?.note}
          address={open.book.category === 'stay' ? (open.book.lodging?.area ?? open.book.stay?.area ?? '') : null}
          onSave={(v) => save(open, v)}
          onUnmark={open.done ? () => unmark(open) : undefined}
          onClose={() => setOpen(null)}
        />
      )}
    </section>
  )
}

function BookRow({ row: r, m, onBook, onUnmark }: { row: Row; m: (eur: number) => string; onBook: () => void; onUnmark: () => void }) {
  const [failed, setFailed] = useState(false)
  const Icon = r.icon
  const ext = r.link && /^https?:/.test(r.link.url)
  const linkProps = ext ? { target: '_blank', rel: 'noopener noreferrer' } : {}
  const toggle = r.book ? (r.done ? onUnmark : onBook) : undefined
  return (
    <li className="flex flex-col gap-2 border-t border-border py-2.5">
      <div className="flex items-center gap-2.5">
        {toggle ? (
          <button
            type="button"
            aria-pressed={r.done}
            aria-label={r.done ? T.BookingList.k15(r.title) : T.BookingList.k14(r.title)}
            onClick={toggle}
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
            <bdi className="truncate text-sm font-semibold">{r.title}</bdi>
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
          {r.stay && <span className="text-xs text-muted">{T.BookingList.k8(m(r.stay.nightly / ILS_PER_EUR))}</span>}
          {r.link && !r.link.button && !r.stay && !r.done && (
            <a href={r.link.url} {...linkProps} onClick={r.key === 'flights' ? markFlightSearch : undefined} className="flex w-fit items-center gap-1 text-xs font-semibold text-accent">
              {r.link.label}
              {ext && <ExternalLink size={12} aria-hidden="true" />}
            </a>
          )}
        </span>
        <End r={r} m={m} onBook={onBook} linkProps={linkProps} ext={!!ext} />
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

/** The end of a row: what was paid, the estimate, or a button */
function End({ r, m, onBook, linkProps, ext }: { r: Row; m: (eur: number) => string; onBook: () => void; linkProps: object; ext: boolean }) {
  if (r.paid)
    return (
      <button type="button" onClick={onBook} aria-label={`${T.BookingList.k48} · ${r.title}`} className="flex shrink-0 flex-col items-end gap-px text-end">
        <b className="text-sm">{m(r.paid.amount)}</b>
        <span className="flex items-center gap-0.5 text-[11px] font-semibold text-accent">
          {T.BookingList.k25}
          <Pencil size={10} aria-hidden="true" />
        </span>
      </button>
    )
  if (r.done && r.book)
    return (
      <button type="button" onClick={onBook} className="flex h-9 shrink-0 items-center rounded-[10px] border-[1.5px] border-dashed border-accent px-2.5 text-[13px] font-semibold text-accent">
        {T.BookingList.k42}
      </button>
    )
  if (r.link?.button && !r.done)
    return (
      <a href={r.link.url} {...linkProps} className="flex h-9 shrink-0 items-center gap-1 rounded-[10px] border-[1.5px] border-accent px-2.5 text-[13px] font-semibold text-accent">
        {r.link.label}
        {ext && <ExternalLink size={13} aria-hidden="true" />}
      </a>
    )
  if (r.estimate && !r.done)
    return (
      <span className="flex shrink-0 flex-col items-end gap-px">
        <b className="text-sm text-muted">~{m(r.estimate)}</b>
        <span className="text-[11px] text-muted">{T.BookingList.k26}</span>
      </span>
    )
  return null
}
