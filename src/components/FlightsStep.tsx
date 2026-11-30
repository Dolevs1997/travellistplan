import { useEffect, useMemo, useState } from 'react'
import { Car, Check, MapPin, Plane } from 'lucide-react'
import { airportMinutes, nearestAirport } from '../data/airports'
import { DEFAULT_FLIGHTS } from '../data/flightPlan'
import { fromMin, parseClock, shortDate } from '../data/helpers'
import { newSession, searchAvailable, spotOf, suggest, type Suggestion } from '../data/placeSearch'
import type { Destination, TripBrief, TripFlights } from '../data/types'
import { cx } from './ui'

type Booked = NonNullable<TripBrief['bookedStays']>[number]

const weekday = (iso: string) => new Intl.DateTimeFormat('he-IL', { weekday: 'long' }).format(new Date(`${iso}T12:00:00`))

/** The wizard's last step: flight times (to fit the first and last day) and where you sleep */
export default function FlightsStep({ brief, patch, end }: { brief: TripBrief; patch: (p: Partial<TripBrief>) => void; end: string }) {
  const f = brief.flights ?? DEFAULT_FLIGHTS
  const set = (p: Partial<TripFlights>) => patch({ flights: { ...f, ...p } })
  const first = brief.legs[0]?.destination
  const last = brief.legs[brief.legs.length - 1]?.destination
  const mode = brief.lodgingMode ?? 'auto'
  if (!first || !last) return null

  return (
    <>
      <div className="flex flex-col gap-1.5">
        <h1 className="text-[28px] leading-tight font-bold">טיסות ולינה</h1>
        <p className="text-[15px] leading-[1.45] text-muted">כדי שהיום הראשון והאחרון יתחילו ויסתיימו בזמן</p>
      </div>

      <FlightCard
        title="הלוך"
        from="תל אביב"
        to={first.name}
        date={brief.start}
        label="נחיתה"
        time={f.arrive}
        number={f.arriveNo}
        place={first}
        toward="עד המרכז"
        onTime={(v) => set({ arrive: v, known: true })}
        onNumber={(v) => set({ arriveNo: v || undefined })}
      />
      <FlightCard
        title="חזור"
        from={last.name}
        to="תל אביב"
        date={end}
        label="המראה"
        time={f.depart}
        number={f.departNo}
        place={last}
        toward="מהמרכז"
        onTime={(v) => set({ depart: v, known: true })}
        onNumber={(v) => set({ departNo: v || undefined })}
      />
      {f.known ? (
        <button type="button" onClick={() => set({ ...DEFAULT_FLIGHTS, arriveNo: undefined, departNo: undefined })} className="min-h-10 text-center text-[13px] font-semibold text-accent">
          עוד אין טיסות? נניח נחיתה בצהריים והמראה בערב
        </button>
      ) : (
        <p className="rounded-[14px] bg-accent/10 px-3 py-2.5 text-[13px] leading-relaxed text-accent">
          אלה שעות משוערות: נחיתה ב-<bdi dir="ltr">13:00</bdi> והמראה ב-<bdi dir="ltr">19:00</bdi>. עדכנו כשיהיו כרטיסים, גם אחרי שהטיול נבנה.
        </p>
      )}

      <fieldset className="flex flex-col gap-1.5">
        <legend className="mb-1.5 text-[13px] font-semibold text-muted">איפה ישנים?</legend>
        <div role="radiogroup" aria-label="איפה ישנים" className="flex flex-col gap-1.5">
          {(
            [
              ['auto', 'בחרו לי אזור מומלץ', 'קרוב למקומות הכי מומלצים בכל עיר'],
              ['booked', 'כבר הזמנתי – אוסיף כתובת', ''],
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
        {mode === 'booked' && <span className="text-xs text-muted">עיר בלי כתובת תקבל אזור מומלץ.</span>}
      </fieldset>
    </>
  )
}

function FlightCard(p: {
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
    <section className="flex flex-col gap-2.5 rounded-card border border-border bg-surface p-3" aria-label={`טיסה ${p.title}`}>
      <div className="flex items-center gap-2 text-[15px] font-bold">
        <Plane size={17} aria-hidden="true" />
        <span className="min-w-0 truncate">
          {p.title} · <bdi>{p.from}</bdi> ← <bdi>{p.to}</bdi>
        </span>
        {p.date && <span className="ms-auto shrink-0 rounded-full bg-raised px-2.5 py-1 text-xs font-semibold text-muted">{`${weekday(p.date)} ${shortDate(p.date)}`}</span>}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <TimeField label={p.label} value={p.time} onChange={p.onTime} />
        <label className="flex flex-col gap-1 text-[13px] font-semibold text-muted">
          מספר טיסה
          <input
            value={p.number ?? ''}
            onChange={(e) => p.onNumber(e.target.value.toUpperCase().slice(0, 8))}
            placeholder="לא חובה"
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
            <b dir="ltr">{airport.code}</b> · {p.toward} כ-{minutes} דק׳ במונית
          </span>
        ) : (
          <span>לא מצאנו שדה תעופה קרוב. נניח כ-45 דק׳ נסיעה.</span>
        )}
      </span>
    </section>
  )
}

function TimeField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  const [draft, setDraft] = useState(value)
  useEffect(() => setDraft(value), [value])
  return (
    <label className="flex flex-col gap-1 text-[13px] font-semibold text-muted">
      {label}
      <input
        dir="ltr"
        inputMode="numeric"
        autoComplete="off"
        value={draft}
        onChange={(e) => {
          setDraft(e.target.value)
          const at = parseClock(e.target.value)
          if (at !== null) onChange(fromMin(at))
        }}
        onFocus={(e) => e.target.select()}
        onBlur={() => setDraft(value)}
        className="h-[46px] rounded-[13px] border-2 border-accent bg-surface text-center text-lg font-bold text-text outline-none"
      />
    </label>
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
        לינה ב{city.name}
        <span className={cx('flex h-[46px] items-center gap-2 rounded-[13px] border bg-surface px-3', value ? 'border-accent' : 'border-border-strong focus-within:border-accent')}>
          <MapPin size={16} className="shrink-0 text-accent" aria-hidden="true" />
          <input
            value={q}
            onChange={(e) => {
              setQ(e.target.value)
              if (value) onChange(null)
            }}
            placeholder="שם המלון או הכתובת"
            autoComplete="off"
            className="min-w-0 flex-1 bg-transparent text-[15px] font-normal text-text outline-none placeholder:text-muted"
          />
          {value && <Check size={16} className="shrink-0 text-accent" aria-label="נמצא" />}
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
