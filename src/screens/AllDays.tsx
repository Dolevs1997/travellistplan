import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ArrowRight, CalendarPlus, Plus, Scale, Sparkles, X } from 'lucide-react'
import FlightRows, { FlightTomorrow } from '../components/FlightRows'
import BookingList from '../components/BookingList'
import BalanceSheet from '../components/BalanceSheet'
import { planBalance } from '../data/balance'
import RoutePicker from '../components/RoutePicker'
import StopTimeSheet from '../components/StopTimeSheet'
import { useRemoveWithUndo } from '../components/UndoRemove'
import { PARTS, nextInPart } from '../data/dayParts'
import { flightPlan, hiddenFlightDay, transferPlans } from '../data/flightPlan'
import { DayVisit, useVisitEditor } from '../components/VisitParts'
import { IconButton, cx } from '../components/ui'
import { durationLabel, freeSlot, shortDate, slotPartLabel, stopDuration, tripLegs } from '../data/helpers'
import { downloadCalendar } from '../data/calendar'
import { KIND_LABEL } from '../data/places'
import { hoursLabel, recommendedMode, transferOptions, type TransferMode } from '../data/transport'
import { DESTINATIONS } from '../data/destinations'
import { briefOf } from '../data/tripEdit'
import { visitsOnDay, type VisitPlan } from '../data/visits'
import type { Day, Destination, Stop } from '../data/types'
import { href, navigate, prefersReducedMotion } from '../router'
import { useTrip } from '../state/TripStore'
import { ARROW, T, tv } from '../i18n'

const WEEKDAY = [T.AllDays.k37, T.AllDays.k36, T.AllDays.k35, T.AllDays.k34, T.AllDays.k33, T.AllDays.k32, T.AllDays.k31]
const dm = shortDate
const weekday = (iso: string) => WEEKDAY[new Date(`${iso}T12:00:00`).getDay()]
const MEAL = (s: Stop) => {
  const h = Number(s.start.slice(0, 2))
  return h < 11 ? T.AllDays.k30 : h < 16 ? T.AllDays.k29 : T.AllDays.k28
}
const MODE_WORD: Record<TransferMode, string> = { רכבת: 'רכבת', אוטובוס: 'אוטובוס', טיסה: 'טיסה', רכב: T.AllDays.k27, מעבורת: 'מעבורת' }

/** One row of a day: a stop, a transfer or a car pick-up */
type Row =
  | { kind: 'stop'; stop: Stop; n: number }
  | { kind: 'move'; time?: string; title: string; meta: string }
  | { kind: 'visit'; plan: VisitPlan }

/** The whole trip on one page: every day, its stops, travel days and free time – and adding it to a calendar */
export default function AllDays() {
  const { state, dispatch } = useTrip()
  const { trip } = state
  const brief = briefOf(trip)
  const legs = tripLegs(trip)
  const visitEditor = useVisitEditor(brief, (p) => dispatch({ type: 'setBrief', brief: { ...brief, ...p } }), trip.days, false)
  const [active, setActive] = useState(trip.days[0]?.id ?? '')
  const { remove, toast } = useRemoveWithUndo()
  const [timing, setTiming] = useState<{ dayId: string; stopId: string } | null>(null)
  const [picker, setPicker] = useState<{ dayId: string; tab: 'rec' | 'manual' } | null>(null)
  // Spreading places from busy days to quiet ones, and the days as they were, to undo it
  const balance = useMemo(() => planBalance(trip), [trip])
  const [balancing, setBalancing] = useState(false)
  const [undoBalance, setUndoBalance] = useState<{ dayId: string; stops: Stop[] }[] | null>(null)
  useEffect(() => {
    if (!undoBalance) return
    const timer = window.setTimeout(() => setUndoBalance(null), 10000)
    return () => window.clearTimeout(timer)
  }, [undoBalance])
  const applyBalance = () => {
    setUndoBalance(balance.changed.map((c) => ({ dayId: c.dayId, stops: trip.days.find((d) => d.id === c.dayId)!.stops })))
    for (const c of balance.changed) dispatch({ type: 'setDayStops', dayId: c.dayId, stops: c.stops })
    setBalancing(false)
  }
  const closeTiming = useCallback(() => setTiming(null), [])
  const closePicker = useCallback(() => setPicker(null), [])
  const flights = flightPlan(trip)
  // An early flight's empty day: its flight ends the day before instead
  const hidden = hiddenFlightDay(trip, flights)
  const moves = transferPlans(trip)
  const sections = useRef(new Map<string, HTMLElement>())
  const stopsCount = trip.days.reduce((n, d) => n + d.stops.length, 0)
  const first = trip.days[0]?.date
  const last = trip.days[trip.days.length - 1]?.date

  // The day chip follows the day being read
  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => {
        const top = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0]
        if (top) setActive((top.target as HTMLElement).dataset.day ?? '')
      },
      { rootMargin: '-140px 0px -55% 0px' },
    )
    sections.current.forEach((el) => io.observe(el))
    return () => io.disconnect()
  }, [trip.days.length])

  const jump = (id: string) => {
    setActive(id)
    sections.current.get(id)?.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' })
  }

  /**
   * Where each day is. A day's own destination when it has one, else its city name (older trips keep only
   * that); a day in a different place from the day before is a travel day.
   */
  const placeOf = (d: Day): { name: string; dest?: Destination } => {
    if (d.destination) return { name: d.destination.name, dest: d.destination }
    const leg = legs.find((l) => l.days.includes(d))
    const known = DESTINATIONS.find((x) => x.name === d.city) ?? (leg?.destination.name === d.city ? leg.destination : undefined)
    return { name: d.city || leg?.destination.name || '', dest: known }
  }
  const places = trip.days.map(placeOf)
  // Which move between places each day is (for the transfer the wizard saved for it)
  const moveIndex = places.map((p, i) => (i > 0 && p.name !== places[i - 1].name ? places.slice(1, i + 1).filter((q, j) => q.name !== places[j].name).length - 1 : -1))

  const rowsFor = (day: Day): Row[] => {
    const rows: Row[] = []
    const i = trip.days.indexOf(day)
    const here = places[i]
    const mi = moveIndex[i]
    const dayVisits = visitsOnDay(trip.brief, i)
    // A visit on the way already shows the drive there and onward
    if (mi >= 0 && !dayVisits.length && !moves.has(day.id)) {
      const from = places[i - 1]
      const mode = (brief.transfers?.[mi] as TransferMode | undefined) ?? (from.dest && here.dest ? recommendedMode(from.dest, here.dest) : undefined)
      const opt = mode && from.dest && here.dest ? transferOptions(from.dest, here.dest).find((o) => o.mode === mode) : undefined
      rows.push({
        kind: 'move',
        time: day.startTime ?? (day.stops.length ? undefined : '09:00'),
        title: mode ? T.AllDays.k26(tv(MODE_WORD[mode] ?? mode), here.name) : T.AllDays.k25(here.name),
        meta: `${from.name} ${ARROW} ${here.name}${opt ? ` · ${hoursLabel(opt.hours)}` : ''}`,
      })
    }
    // A rental car is picked up on the first day in its city
    if ((i === 0 || mi >= 0) && here.dest) {
      const rental = brief.rentals?.[here.dest.id]
      if (rental) rows.push({ kind: 'move', title: T.AllDays.k24, meta: [rental.pickup, rental.company].filter(Boolean).join(' · ') })
    }
    const free = day.stops.filter((s) => !s.visitId)
    let v = 0
    free.forEach((s, n) => {
      const at = Number(s.start.slice(0, 2)) * 60 + Number(s.start.slice(3))
      while (dayVisits[v] && dayVisits[v].leave < at) rows.push({ kind: 'visit', plan: dayVisits[v++] })
      rows.push({ kind: 'stop', stop: s, n: n + 1 })
    })
    while (dayVisits[v]) rows.push({ kind: 'visit', plan: dayVisits[v++] })
    return rows
  }

  const cityLine = (day: Day, i: number) =>
    T.AllDays.k23(i + 1, weekday(day.date), dm(day.date), moveIndex[i] >= 0 ? `${places[i - 1].name} ${ARROW} ${places[i].name}` : places[i].name)

  return (
    <div className="mx-auto flex min-h-full max-w-[560px] flex-col pb-10">
      <header className="sticky top-0 z-20 flex flex-col gap-3 bg-bg/95 px-4 pt-4 pb-3 backdrop-blur">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-2.5">
            <IconButton label={T.AllDays.k22} onClick={() => (history.length > 1 ? history.back() : navigate('/overview'))}>
              <ArrowRight size={20} aria-hidden="true" />
            </IconButton>
            <div className="flex min-w-0 flex-col gap-0.5">
              <h1 className="text-[26px] leading-tight font-bold">{T.AllDays.k21}</h1>
              <span className="truncate text-xs text-muted">
                {trip.name}
                {first && last ? (
                  <>
                    {' · '}
                    <bdi dir="ltr">
                      {dm(first)}–{dm(last)}
                    </bdi>
                  </>
                ) : null}{' '}
                · {stopsCount} {T.AllDays.k20}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => downloadCalendar(trip)}
            className="flex h-11 shrink-0 items-center gap-1.5 rounded-xl border border-border-strong bg-surface px-3 text-sm font-semibold"
            aria-label={T.AllDays.k19}
          >
            <CalendarPlus size={17} aria-hidden="true" />
            {T.AllDays.k18}
          </button>
        </div>
        <div role="group" aria-label={T.AllDays.k17} className="no-scrollbar -mx-4 flex gap-1.5 overflow-x-auto px-4">
          {trip.days.map((d, i) => d.id !== hidden && (
            <button
              key={d.id}
              type="button"
              aria-pressed={active === d.id}
              onClick={() => jump(d.id)}
              className={cx(
                'h-9 shrink-0 rounded-full px-3.5 text-[13px]',
                active === d.id
                  ? 'bg-accent font-semibold text-on-accent'
                  : d.stops.length
                    ? 'border border-border bg-surface font-medium'
                    : 'border border-dashed border-accent-2/60 bg-accent-2/8 font-medium text-accent-2',
              )}
            >
              {T.AllDays.k16} {i + 1}
            </button>
          ))}
        </div>
      </header>

      {(balance.moves.length > 0 || undoBalance) && (
        <div className="px-4 pt-3">
          {undoBalance ? (
            <div role="status" className="flex items-center justify-between gap-3 rounded-card bg-text px-3.5 py-2.5 text-sm text-bg">
              {T.AllDays.k50}
              <button
                type="button"
                onClick={() => {
                  for (const u of undoBalance) dispatch({ type: 'setDayStops', dayId: u.dayId, stops: u.stops })
                  setUndoBalance(null)
                }}
                className="h-9 rounded-[10px] px-3 font-semibold underline-offset-2 hover:underline"
              >
                {T.AllDays.k47}
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setBalancing(true)}
              className="flex w-full items-center gap-2.5 rounded-card border border-accent/30 bg-accent/8 px-3.5 py-3 text-start"
            >
              <Scale size={18} className="shrink-0 text-accent" aria-hidden="true" />
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="text-sm font-bold text-accent">{T.AllDays.k38}</span>
                <span className="text-xs text-muted">{T.AllDays.k51(balance.moves.length)}</span>
              </span>
            </button>
          )}
        </div>
      )}
      {balancing && balance.moves.length > 0 && <BalanceSheet plan={balance} onApply={applyBalance} onClose={() => setBalancing(false)} />}
      {trip.brief?.flights && <BookingList trip={trip} />}
      <div className="flex flex-col gap-3.5 px-4 pt-3.5">
        {trip.days.map((day, i) => {
          if (day.id === hidden) return null
          const rows = rowsFor(day)
          const slot = freeSlot(day)
          const hasVisit = rows.some((r) => r.kind === 'visit')
          const arrive = flights.arrive?.dayId === day.id ? flights.arrive : null
          const depart = flights.depart?.dayId === day.id ? flights.depart : null
          const move = moves.get(day.id)
          const empty = day.stops.length === 0 && !hasVisit && !arrive && !depart && !move
          return (
            <section
              key={day.id}
              data-day={day.id}
              ref={(el) => {
                if (el) sections.current.set(day.id, el)
                else sections.current.delete(day.id)
              }}
              aria-label={T.AllDays.k13(i + 1)}
              className={cx(
                'scroll-mt-[136px] rounded-[22px] p-4',
                empty && rows.length === 0 ? 'border-[1.5px] border-dashed border-accent-2/60 bg-accent-2/6' : 'border border-border bg-surface',
              )}
            >
              <div className={cx('flex items-start justify-between gap-3', (rows.length > 0 || arrive || depart || move) && 'border-b border-border pb-3')}>
                <div className="flex min-w-0 flex-col gap-0.5">
                  <span className={cx('text-xs font-semibold', empty && rows.length === 0 ? 'text-accent-2' : 'text-accent')}>{cityLine(day, i)}</span>
                  <h2 className="text-lg font-bold">{empty ? (rows.length ? day.title || T.AllDays.k15 : T.AllDays.k14) : day.title || T.AllDays.k13(i + 1)}</h2>
                </div>
                {empty && (
                  <a href={href(`/add/${day.id}`)} className="flex h-9 shrink-0 items-center gap-1 rounded-xl border border-accent-2/60 px-3 text-[13px] font-semibold text-accent-2">
                    <Plus size={15} aria-hidden="true" />
                    {T.AllDays.k12}
                  </a>
                )}
              </div>

              {(arrive || depart || move) && (
                <div className="pt-2">
                  {move && <FlightRows rows={move.rows} label={T.AllDays.k25(day.city)} />}
                  {arrive && <FlightRows rows={arrive.rows} label={T.AllDays.k11} edit={href('/flights')} />}
                  {depart && <FlightRows rows={depart.before} label={T.AllDays.k10} />}
                </div>
              )}
              {rows.length > 0 && (
                <ol className="flex flex-col">
                  {rows.map((r, j) => (
                    <li key={r.kind === 'stop' ? r.stop.id : r.kind === 'visit' ? r.plan.visit.id : `m-${j}`} className={cx(j < rows.length - 1 && r.kind !== 'visit' && 'border-b border-border')}>
                      {r.kind === 'visit' ? (
                        <DayVisit plan={r.plan} day={day} onEdit={() => visitEditor.openVisit(r.plan.visit)} />
                      ) : r.kind === 'stop' ? (
                        <div className="flex items-center gap-2.5 py-2.5">
                          <button
                            type="button"
                            dir="ltr"
                            onClick={() => setTiming({ dayId: day.id, stopId: r.stop.id })}
                            aria-label={T.AllDays.k9(r.stop.name, r.stop.start, r.stop.end)}
                            className="flex h-8 w-[58px] shrink-0 items-center justify-center rounded-[9px] bg-accent/12 text-[14px] font-bold text-accent hover:bg-accent/20"
                          >
                            {r.stop.start}
                          </button>
                          <a href={href(`/place/${r.stop.id}`)} className="flex min-w-0 flex-1 flex-col gap-0.5">
                            <span className="truncate text-[15px] font-semibold">{r.stop.name}</span>
                            <StopMeta stop={r.stop} />
                          </a>
                          <button type="button" onClick={() => remove(day, r.stop.id, true)} aria-label={T.AllDays.k8(r.stop.name)} className="flex size-9 shrink-0 items-center justify-center rounded-full text-muted hover:text-accent-2">
                            <X size={16} aria-hidden="true" />
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-start gap-3.5 py-3">
                          <b className="w-12 shrink-0 pt-px text-[15px]">{r.time ?? ''}</b>
                          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                            <span className="truncate text-[15px] font-semibold text-accent">{r.title}</span>
                            <span className="truncate text-xs text-muted">{r.meta}</span>
                          </span>
                        </div>
                      )}
                    </li>
                  ))}
                </ol>
              )}

              {depart && depart.after.length > 0 && <FlightRows rows={depart.after} label={T.AllDays.k7} edit={href('/flights')} />}
              {flights.depart?.early?.eveId === day.id && (
                <div className="mt-2">
                  <FlightTomorrow early={flights.depart.early} edit={href('/flights')} />
                </div>
              )}
              {!hasVisit && (
                <div className="mt-2 flex flex-col gap-1.5">
                  {!empty && slot && (
                    <span className="text-xs font-semibold text-accent-2">
                      {slotPartLabel(slot.start)} {T.AllDays.k6}<bdi dir="ltr">{slot.start}</bdi>
                    </span>
                  )}
                  <div className="grid grid-cols-2 gap-1.5">
                    <button type="button" onClick={() => setPicker({ dayId: day.id, tab: 'rec' })} className="flex h-11 items-center justify-center gap-1.5 rounded-[13px] bg-accent text-sm font-semibold text-on-accent">
                      <Sparkles size={15} aria-hidden="true" />
                      {T.AllDays.k5}
                    </button>
                    <button type="button" onClick={() => setPicker({ dayId: day.id, tab: 'manual' })} className="flex h-11 items-center justify-center gap-1.5 rounded-[13px] border-[1.5px] border-accent text-sm font-semibold text-accent">
                      <Plus size={15} aria-hidden="true" />
                      {T.AllDays.k4}
                    </button>
                  </div>
                </div>
              )}
            </section>
          )
        })}
      </div>
      {visitEditor.sheet}
      {(() => {
        const i = trip.days.findIndex((d) => d.id === timing?.dayId)
        const day = trip.days[i]
        const stop = day?.stops.find((s) => s.id === timing?.stopId)
        return day && stop ? (
          <StopTimeSheet
            key={stop.id}
            stop={stop}
            day={day}
            number={i + 1}
            onClose={closeTiming}
            onSave={(stops) => {
              dispatch({ type: 'setDayStops', dayId: day.id, stops })
              setTiming(null)
            }}
          />
        ) : null
      })()}
      {(() => {
        const i = trip.days.findIndex((d) => d.id === picker?.dayId)
        const day = trip.days[i]
        const near = day && (places[i].dest ?? legs.find((l) => l.days.includes(day))?.destination)
        return day && near && picker ? (
          <RoutePicker
            day={day}
            number={i + 1}
            near={near}
            initialPart={PARTS.find((p) => nextInPart(day, p.id).free)?.id ?? 'evening'}
            initialTab={picker.tab}
            onClose={closePicker}
          />
        ) : null
      })()}
      {toast}
    </div>
  )
}

function StopMeta({ stop: s }: { stop: Stop }) {
  const parts: { text: string; orange?: boolean }[] = []
  if (s.kind === 'food') parts.push({ text: MEAL(s) })
  if (s.area && s.kind !== 'food') parts.push({ text: s.area.split(',')[0] })
  if (s.kind !== 'food') parts.push({ text: durationLabel(stopDuration(s)) })
  if (s.heritage) parts.push({ text: T.AllDays.k3 })
  else if (s.kind === 'food') parts.push({ text: s.info?.description || KIND_LABEL[s.kind] })
  if (s.needsBooking) parts.push({ text: s.booked ? T.AllDays.k2 : T.AllDays.k1, orange: !s.booked })
  return (
    <span className="truncate text-xs text-muted">
      {parts.map((p, i) => (
        <span key={i} className={p.orange ? 'font-medium text-accent-2' : undefined}>
          {i > 0 ? ' · ' : ''}
          {p.text}
        </span>
      ))}
    </span>
  )
}
