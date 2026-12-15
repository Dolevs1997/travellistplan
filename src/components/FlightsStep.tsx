import { useEffect, useMemo, useState } from 'react'
import { Car, Check, Clock, ExternalLink, MapPin, Plane } from 'lucide-react'
import { airportMinutes, nearestAirport } from '../data/airports'
import { DEFAULT_FLIGHTS } from '../data/flightPlan'
import { flightLinks } from '../data/bookingLinks'
import { TIER_LABEL } from '../data/brief'
import { shortDate } from '../data/helpers'
import { newSession, searchAvailable, spotOf, suggest, type Suggestion } from '../data/placeSearch'
import type { Destination, TripBrief, TripFlights } from '../data/types'
import PasteFlights, { flightsFrom } from './PasteFlights'
import { cx } from './ui'
import ClockSheet from './ClockSheet'
import { markFlightSearch } from '../data/flightReturn'
import { ARROW, LOCALE, T } from '../i18n'

type Booked = NonNullable<TripBrief['bookedStays']>[number]

const weekday = (iso: string) => new Intl.DateTimeFormat(LOCALE, { weekday: 'long' }).format(new Date(`${iso}T12:00:00`))

/** The wizard's last step: flight times (to fit the first and last day) and where you sleep */
export default function FlightsStep({ brief, patch, end }: { brief: TripBrief; patch: (p: Partial<TripBrief>) => void; end: string }) {
  const f = brief.flights ?? DEFAULT_FLIGHTS
  const set = (p: Partial<TripFlights>) => patch({ flights: { ...f, ...p } })
  const first = brief.legs[0]?.destination
  const last = brief.legs[brief.legs.length - 1]?.destination
  const mode = brief.lodgingMode ?? 'suggest'
  const stayType = brief.stayType ?? 'any'
  const search = flightLinks(brief, brief.start, end)
  if (!first || !last) return null

  return (
    <>
      <div className="flex flex-col gap-1.5">
        <h1 className="text-[28px] leading-tight font-bold">{T.FlightsStep.k28}</h1>
        <p className="text-[15px] leading-[1.45] text-muted">{T.FlightsStep.k27}</p>
      </div>

      {search && (
        <section className="flex flex-col gap-2 rounded-card bg-accent/10 p-3" aria-label={T.FlightsStep.k29}>
          <span className="flex items-center gap-2 text-sm font-bold text-accent">
            <Plane size={17} aria-hidden="true" />
            {T.FlightsStep.k29}
          </span>
          <span className="text-xs leading-relaxed text-accent">{T.FlightsStep.k30(search.toName, shortDate(brief.start), search.fromName, shortDate(end), brief.adults + brief.children.length)}</span>
          <span className="flex gap-2">
            {(
              [
                ['Google Flights', search.google],
                ['Skyscanner', search.skyscanner],
              ] as const
            ).map(([label, url]) => (
              <a key={label} href={url} target="_blank" rel="noopener noreferrer" onClick={markFlightSearch} className="flex h-11 flex-1 items-center justify-center gap-1.5 rounded-xl border-[1.5px] border-accent bg-surface text-[13px] font-bold text-accent">
                {label}
                <ExternalLink size={14} aria-hidden="true" />
              </a>
            ))}
          </span>
        </section>
      )}

      <PasteFlights first={first} last={last} onParsed={(p) => patch({ flights: flightsFrom(p, f) })} />

      <FlightCard
        title={T.FlightsStep.k26}
        from={T.FlightsStep.k22}
        to={first.name}
        date={brief.start}
        label={T.FlightsStep.k25}
        time={f.arrive}
        number={f.arriveNo}
        place={first}
        toward={T.FlightsStep.k24}
        onTime={(v) => set({ arrive: v, known: true })}
        onNumber={(v) => set({ arriveNo: v || undefined })}
      />
      <FlightCard
        title={T.FlightsStep.k23}
        from={last.name}
        to={T.FlightsStep.k22}
        date={end}
        label={T.FlightsStep.k21}
        time={f.depart}
        number={f.departNo}
        place={last}
        toward={T.FlightsStep.k20}
        onTime={(v) => set({ depart: v, known: true })}
        onNumber={(v) => set({ departNo: v || undefined })}
      />
      {f.known ? (
        <button type="button" onClick={() => set({ ...DEFAULT_FLIGHTS, arriveNo: undefined, departNo: undefined })} className="min-h-10 text-center text-[13px] font-semibold text-accent">
          {T.FlightsStep.k19}
        </button>
      ) : (
        <p className="rounded-[14px] bg-accent/10 px-3 py-2.5 text-[13px] leading-relaxed text-accent">
          {T.FlightsStep.k18}<bdi dir="ltr">13:00</bdi> {T.FlightsStep.k17}<bdi dir="ltr">19:00</bdi>{T.FlightsStep.k16}
        </p>
      )}

      <fieldset className="flex flex-col gap-1.5">
        <legend className="mb-1.5 text-[13px] font-semibold text-muted">{T.FlightsStep.k15}</legend>
        <div role="radiogroup" aria-label={T.FlightsStep.k14} className="flex flex-col gap-1.5">
          {(
            [
              ['suggest', T.FlightsStep.k31, T.FlightsStep.k32(TIER_LABEL[brief.tier === 'custom' ? 'comfort' : brief.tier])],
              ['auto', T.FlightsStep.k33, T.FlightsStep.k12],
              ['booked', T.FlightsStep.k11, ''],
            ] as const
          ).map(([id, label, hint]) => (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={mode === id}
              onClick={() => patch({ lodgingMode: id })}
              className={cx('flex min-h-[48px] items-center gap-2.5 rounded-[13px] px-3 py-1.5 text-start text-sm', mode === id ? 'border-2 border-accent bg-accent/6 font-semibold' : 'border border-border bg-surface')}
            >
              <span className={cx('size-[18px] shrink-0 rounded-full', mode === id ? 'border-[5px] border-accent' : 'border-[1.5px] border-border-strong')} aria-hidden="true" />
              <span className="flex flex-col">
                {label}
                {hint && <span className="text-xs font-normal text-muted">{hint}</span>}
              </span>
            </button>
          ))}
        </div>
        {mode === 'suggest' && (
          <div role="radiogroup" aria-label={T.FlightsStep.k34} className="flex gap-1.5">
            {(
              [
                ['hotel', T.FlightsStep.k35],
                ['apartment', T.FlightsStep.k36],
                ['any', T.FlightsStep.k37],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={stayType === id}
                onClick={() => patch({ stayType: id })}
                className={cx('h-10 flex-1 rounded-xl text-[13px]', stayType === id ? 'border-2 border-accent bg-accent/6 font-bold text-accent' : 'border border-border-strong bg-surface font-medium')}
              >
                {label}
              </button>
            ))}
          </div>
        )}
        {mode === 'booked' &&
          brief.legs.map((leg, i) => (
            <BookedField
              key={`${leg.destination.id}-${i}`}
              city={leg.destination}
              value={brief.bookedStays?.[i] ?? null}
              onChange={(v) => {
                const list = [...(brief.bookedStays ?? [])]
                list[i] = v
                patch({ bookedStays: list })
              }}
            />
          ))}
        {mode === 'booked' && <span className="text-xs text-muted">{T.FlightsStep.k10}</span>}
      </fieldset>
    </>
  )
}

export function FlightCard(p: {
  title: string
  from: string
  to: string
  date: string
  label: string
  time: string
  number?: string
  place: Destination
  toward: string
  onTime: (v: string) => void
  onNumber: (v: string) => void
}) {
  const airport = nearestAirport(p.place)
  const minutes = airportMinutes(airport, p.place)
  return (
    <section className="flex flex-col gap-2.5 rounded-card border border-border bg-surface p-3" aria-label={T.FlightsStep.k9(p.title)}>
      <div className="flex items-center gap-2 text-[15px] font-bold">
        <Plane size={17} aria-hidden="true" />
        <span className="min-w-0 truncate">
          {p.title} · <bdi>{p.from}</bdi> {ARROW} <bdi>{p.to}</bdi>
        </span>
        {p.date && <span className="ms-auto shrink-0 rounded-full bg-raised px-2.5 py-1 text-xs font-semibold text-muted">{`${weekday(p.date)} ${shortDate(p.date)}`}</span>}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <TimeField label={p.label} value={p.time} onChange={p.onTime} />
        <label className="flex flex-col gap-1 text-[13px] font-semibold text-muted">
          {T.FlightsStep.k8}
          <input
            value={p.number ?? ''}
            onChange={(e) => p.onNumber(e.target.value.toUpperCase().slice(0, 8))}
            placeholder={T.FlightsStep.k7}
            dir="ltr"
            autoComplete="off"
            className="h-[46px] rounded-[13px] border border-border-strong bg-surface px-3 text-center text-base font-semibold text-text outline-none placeholder:text-sm placeholder:font-normal placeholder:text-muted focus:border-accent"
          />
        </label>
      </div>
      <span className="flex items-center gap-2 rounded-[13px] bg-bg px-2.5 py-2 text-[13px]">
        <Car size={15} className="shrink-0" aria-hidden="true" />
        {airport ? (
          <span>
            <b dir="ltr">{airport.code}</b> · {p.toward} {T.FlightsStep.k6}{minutes} {T.FlightsStep.k5}
          </span>
        ) : (
          <span>{T.FlightsStep.k4}</span>
        )}
      </span>
    </section>
  )
}

function TimeField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="flex flex-col gap-1 text-[13px] font-semibold text-muted">
      {label}
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={T.FlightsStep.k42(label, value)}
        className="flex h-[46px] items-center justify-center gap-1.5 rounded-[13px] border-2 border-accent bg-surface text-lg font-bold text-text tabular-nums"
      >
        <Clock size={16} className="text-accent" aria-hidden="true" />
        <bdi dir="ltr">{value}</bdi>
      </button>
      {open && (
        <ClockSheet
          title={label}
          value={value}
          onClose={() => setOpen(false)}
          onSave={(v) => {
            onChange(v)
            setOpen(false)
          }}
        />
      )}
    </div>
  )
}

function BookedField({ city, value, onChange }: { city: Destination; value: Booked; onChange: (v: Booked) => void }) {
  const session = useMemo(newSession, [])
  const [q, setQ] = useState(value?.name ?? '')
  const [hits, setHits] = useState<Suggestion[]>([])

  useEffect(() => {
    const text = q.trim()
    if (value || text.length < 3 || !searchAvailable()) {
      setHits([])
      return
    }
    const ctrl = new AbortController()
    const timer = window.setTimeout(() => {
      suggest(text, city, session, ctrl.signal)
        .then((r) => !ctrl.signal.aborted && setHits(r.slice(0, 4)))
        .catch(() => !ctrl.signal.aborted && setHits([]))
    }, 300)
    return () => {
      window.clearTimeout(timer)
      ctrl.abort()
    }
  }, [q, value, city, session])

  const choose = async (s: Suggestion) => {
    const at = await spotOf(s, session).catch(() => null)
    setHits([])
    setQ(s.main)
    if (at) onChange({ name: s.main, address: s.secondary?.split(',')[0], lat: at.lat, lng: at.lng })
  }

  return (
    <div className="flex flex-col gap-1">
      <label className="flex flex-col gap-1 text-[13px] font-semibold text-muted">
        {T.FlightsStep.k3}{city.name}
        <span className={cx('flex h-[46px] items-center gap-2 rounded-[13px] border bg-surface px-3', value ? 'border-accent' : 'border-border-strong focus-within:border-accent')}>
          <MapPin size={16} className="shrink-0 text-accent" aria-hidden="true" />
          <input
            value={q}
            onChange={(e) => {
              setQ(e.target.value)
              if (value) onChange(null)
            }}
            placeholder={T.FlightsStep.k2}
            autoComplete="off"
            className="min-w-0 flex-1 bg-transparent text-[15px] font-normal text-text outline-none placeholder:text-muted"
          />
          {value && <Check size={16} className="shrink-0 text-accent" aria-label={T.FlightsStep.k1} />}
        </span>
      </label>
      {hits.map((s) => (
        <button key={s.id} type="button" onClick={() => choose(s)} className="flex min-h-11 items-center gap-2 rounded-lg px-2 text-start text-sm hover:bg-raised">
          <MapPin size={15} className="shrink-0 text-accent" aria-hidden="true" />
          <span className="flex min-w-0 flex-col">
            <bdi className="truncate font-semibold">{s.main}</bdi>
            {s.secondary && <bdi className="truncate text-xs text-muted">{s.secondary}</bdi>}
          </span>
        </button>
      ))}
    </div>
  )
}
