import { useCallback, useEffect, useRef, useState } from 'react'
import { ArrowRight, BedDouble, ChevronDown, ChevronUp, ClipboardPaste, Clock, GripVertical, Plus, Sparkles, X } from 'lucide-react'
import RoutePicker from '../components/RoutePicker'
import StopTimeSheet from '../components/StopTimeSheet'
import { DayVisit, useVisitEditor } from '../components/VisitParts'
import { DndContext, KeyboardSensor, PointerSensor, TouchSensor, closestCenter, useDroppable, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core'
import { SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { IconButton, IconTile, cx } from '../components/ui'
import { usePlacePhoto } from '../data/cityPhoto'
import { PARTS, moveToPart, nextInPart, partOf, type DayPart } from '../data/dayParts'
import { searchPlaces, KIND_LABEL } from '../data/places'
import { fromMin, hasLocation, shortDate, timeRange, tripLegs } from '../data/helpers'
import { briefOf } from '../data/tripEdit'
import { visitsOnDay } from '../data/visits'
import type { Day, Destination, Stop } from '../data/types'
import { useTrip } from '../state/TripStore'
import { href, navigate } from '../router'
import { LOCALE, T } from '../i18n'

const formatDay = (iso: string) => new Intl.DateTimeFormat(LOCALE, { weekday: 'long' }).format(new Date(`${iso}T12:00:00`))

/** Which day was open (and, when leaving for a place page, how far down), so coming back lands on it */
type RouteSpot = { day: string | null; y?: number }
const routeKey = (tripId: string) => `trip-planner:route:${tripId}`
const readRouteSpot = (tripId: string): RouteSpot | null => {
  try {
    const raw = sessionStorage.getItem(routeKey(tripId))
    return raw ? (JSON.parse(raw) as RouteSpot) : null
  } catch {
    return null
  }
}
const writeRouteSpot = (tripId: string, spot: RouteSpot) => {
  try {
    sessionStorage.setItem(routeKey(tripId), JSON.stringify(spot))
  } catch {
    // Without storage the screen just opens on the first day
  }
}

/** "I have a route": add the places planned for each day, city by city, and where you sleep */
export default function BuildOwn() {
  const { state } = useTrip()
  const { trip } = state
  const legs = tripLegs(trip)
  const [saved] = useState(() => {
    const spot = readRouteSpot(trip.id)
    return spot && (spot.day === null || trip.days.some((d) => d.id === spot.day)) ? spot : null
  })
  const [city, setCity] = useState(() => Math.max(0, saved?.day ? legs.findIndex((l) => l.days.some((d) => d.id === saved.day)) : 0))
  const leg = legs[Math.min(city, legs.length - 1)]
  const [openDay, setOpenDay] = useState<string | null>(saved ? saved.day : (leg?.days[0]?.id ?? null))
  const [pasting, setPasting] = useState(false)

  useEffect(() => writeRouteSpot(trip.id, { day: openDay }), [trip.id, openDay])
  useEffect(() => {
    if (saved?.y === undefined) return
    const frame = requestAnimationFrame(() => window.scrollTo(0, saved.y!))
    return () => cancelAnimationFrame(frame)
  }, [saved])

  const placed = trip.days.reduce((n, d) => n + d.stops.length, 0)
  const empty = trip.days.filter((d) => d.stops.length === 0).length

  if (!leg) {
    return (
      <div className="mx-auto flex max-w-[560px] flex-col items-center gap-4 px-5 pt-16 text-center">
        <p className="text-muted">{T.BuildOwn.k50}</p>
        <button type="button" onClick={() => navigate('/edit')} className="h-11 rounded-tile bg-accent px-5 font-semibold text-on-accent">
          {T.BuildOwn.k49}
        </button>
      </div>
    )
  }

  const pickCity = (i: number) => {
    setCity(i)
    setOpenDay(legs[i].days[0]?.id ?? null)
  }
  const dayNumber = (d: Day) => trip.days.indexOf(d) + 1

  return (
    <div
      className="mx-auto flex min-h-full max-w-[560px] flex-col pb-[130px]"
      onClickCapture={(e) => {
        if ((e.target as Element).closest('a[href^="#/"]')) writeRouteSpot(trip.id, { day: openDay, y: window.scrollY })
      }}
    >
      <div className="flex flex-col gap-3 px-5 pt-4">
        <header className="flex items-center gap-3">
          {/* Back to the screen you came from (editing, the city screen…); the trip editor when opened directly */}
          <IconButton label={T.BuildOwn.k48} onClick={() => (history.length > 1 ? history.back() : navigate('/edit'))}>
            <ArrowRight size={20} aria-hidden="true" />
          </IconButton>
          <div className="flex flex-1 flex-col gap-0.5">
            <h1 className="text-[22px] font-bold">{T.BuildOwn.k47}</h1>
            <span className="text-[13px] text-muted">{T.BuildOwn.k46}</span>
          </div>
        </header>

        <button
          type="button"
          aria-expanded={pasting}
          onClick={() => setPasting(!pasting)}
          className="flex h-12 items-center justify-center gap-2 rounded-[14px] border border-border-strong bg-surface text-sm font-medium"
        >
          <ClipboardPaste size={18} className="text-accent" aria-hidden="true" />
          {T.BuildOwn.k45}
        </button>
        {pasting && openDay && <PasteRoute dayId={openDay} dayLabel={T.BuildOwn.k27(dayNumber(trip.days.find((d) => d.id === openDay)!))} near={leg.destination} onDone={() => setPasting(false)} />}

        {legs.length > 1 && (
          <div role="tablist" aria-label={T.BuildOwn.k44} className={cx('grid gap-1 rounded-[14px] bg-raised p-1')} style={{ gridTemplateColumns: `repeat(${legs.length}, minmax(0, 1fr))` }}>
            {legs.map((l, i) => {
              const nights = l.days.length - (i === legs.length - 1 ? 1 : 0)
              return (
                <button
                  key={`${l.destination.id}-${i}`}
                  type="button"
                  role="tab"
                  aria-selected={i === city}
                  onClick={() => pickCity(i)}
                  className={cx('h-10 truncate rounded-[11px] px-2 text-sm', i === city ? 'bg-surface font-semibold shadow-[0_1px_3px_rgba(21,24,29,0.1)]' : 'font-medium text-muted')}
                >
                  {l.destination.name} · {nights === 1 ? T.BuildOwn.k43 : T.BuildOwn.k42(nights)}
                </button>
              )
            })}
          </div>
        )}

        <LodgingRow destination={leg.destination} checkIn={leg.days[0].date} checkOut={leg.days[leg.days.length - 1].date} legIndex={Math.min(city, legs.length - 1)} />

        {leg.days.map((d) =>
          openDay === d.id ? (
            <OpenDay key={d.id} day={d} number={dayNumber(d)} near={leg.destination} onClose={() => setOpenDay(null)} />
          ) : (
            <button
              key={d.id}
              type="button"
              aria-expanded={false}
              onClick={() => setOpenDay(d.id)}
              className={cx(
                'flex h-[52px] items-center gap-2.5 rounded-2xl px-3.5 text-start',
                d.stops.length ? 'border border-border bg-surface' : 'border-[1.5px] border-dashed border-accent-2/70 bg-accent-2/6',
              )}
            >
              <span className="flex-1 text-[15px] font-semibold">
                {T.BuildOwn.k26} {dayNumber(d)} · {formatDay(d.date)} {shortDate(d.date)}
              </span>
              <span className={cx('text-[13px]', d.stops.length ? 'text-muted' : 'text-accent-2')}>{d.stops.length ? (d.stops.length === 1 ? T.BuildOwn.k3 : T.BuildOwn.k2(d.stops.length)) : T.BuildOwn.k41}</span>
              <ChevronDown size={18} className={d.stops.length ? '' : 'text-accent-2'} aria-hidden="true" />
            </button>
          ),
        )}
      </div>

      <div className="fixed inset-x-0 bottom-0 z-20 mx-auto flex max-w-[560px] flex-col gap-2 border-t border-border bg-surface px-5 pt-3 pb-[max(20px,env(safe-area-inset-bottom))]">
        <span className="text-center text-[13px] text-muted">
          {placed === 1 ? T.BuildOwn.k3 : T.BuildOwn.k2(placed)}
          {empty ? ` · ${empty === 1 ? T.BuildOwn.k40 : T.BuildOwn.k39(empty)}` : ''} {T.BuildOwn.k38}
        </span>
        <button type="button" onClick={() => navigate('/trip/schedule')} className="h-[52px] rounded-2xl bg-accent text-base font-semibold text-on-accent">
          {T.BuildOwn.k37}
        </button>
      </div>
    </div>
  )
}

/** Where you sleep in this city: the saved place, and a link to the lodging map to choose or change it */
function LodgingRow({ destination, checkIn, checkOut, legIndex }: { destination: Destination; checkIn: string; checkOut: string; legIndex: number }) {
  const { state } = useTrip()
  const stay = (state.trip.lodgings ?? []).find((l) => l.checkIn <= checkOut && l.checkOut > checkIn)
  return (
    <a href={href(`/lodging/${legIndex}`)} className="flex items-center gap-2.5 rounded-2xl border border-border bg-surface px-3 py-2.5">
      <BedDouble size={20} className="shrink-0 text-accent" aria-hidden="true" />
      <span className="flex flex-1 flex-col gap-px">
        <span className="text-xs text-muted">{T.BuildOwn.k36}{destination.name}</span>
        <span className={cx('text-[15px] font-semibold', !stay && 'text-accent-2')}>{stay ? stay.name : T.BuildOwn.k35}</span>
      </span>
      <span className="text-[13px] font-semibold text-accent">{stay ? T.BuildOwn.k34 : T.BuildOwn.k33}</span>
    </a>
  )
}

/** An open day: its places as cards by morning, afternoon and evening; drag between them; add by recommendation or by hand */
function OpenDay({ day, number, near, onClose }: { day: Day; number: number; near: Destination; onClose: () => void }) {
  const { state, dispatch } = useTrip()
  const { trip } = state
  const brief = briefOf(trip)
  const visitEditor = useVisitEditor(brief, (p) => dispatch({ type: 'setBrief', brief: { ...brief, ...p } }), trip.days, false)
  const plans = visitsOnDay(trip.brief, trip.days.indexOf(day))
  const [picker, setPicker] = useState<{ part: DayPart; tab: 'rec' | 'manual' } | null>(null)
  const [moved, setMoved] = useState<{ name: string; action: string; from: string; to: string; before: Stop[] } | null>(null)
  const [timing, setTiming] = useState<string | null>(null)
  const timer = useRef<number | undefined>(undefined)
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }), useSensor(TouchSensor, { activationConstraint: { delay: 160, tolerance: 8 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }))
  const free = day.stops.filter((s) => !s.visitId)
  const ids = free.map((s) => s.id)
  const closePicker = useCallback(() => setPicker(null), [])
  const closeTiming = useCallback(() => setTiming(null), [])
  const timingStop = day.stops.find((s) => s.id === timing)
  const notify = (note: NonNullable<typeof moved>) => {
    setMoved(note)
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setMoved(null), 7000)
  }
  useEffect(() => () => window.clearTimeout(timer.current), [])

  const nameOf = (id: string | number) => day.stops.find((s) => s.id === id)?.name ?? ''
  const accessibility = {
    screenReaderInstructions: { draggable: T.BuildOwn.k32 },
    announcements: {
      onDragStart: ({ active }: { active: { id: string | number } }) => T.BuildOwn.k31(nameOf(active.id)),
      onDragOver: () => undefined,
      onDragEnd: ({ active }: { active: { id: string | number } }) => T.BuildOwn.k30(nameOf(active.id)),
      onDragCancel: ({ active }: { active: { id: string | number } }) => T.BuildOwn.k29(nameOf(active.id)),
    },
  }

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return
    const stop = day.stops.find((s) => s.id === active.id)
    if (!stop) return
    const overId = String(over.id)
    const target = overId.startsWith('part:') ? (overId.slice(5) as DayPart) : partOf(day.stops.find((s) => s.id === overId)?.start ?? stop.start)
    const next = moveToPart(day, stop.id, target, overId.startsWith('part:') ? undefined : overId)
    dispatch({ type: 'setDayStops', dayId: day.id, stops: next })
    if (target !== partOf(stop.start)) {
      const now = next.find((s) => s.id === stop.id)!
      notify({ name: stop.name, action: T.BuildOwn.k28(PARTS.find((p) => p.id === target)!.label), from: stop.start, to: now.start, before: day.stops })
    }
  }

  return (
    <section className="flex flex-col gap-2 rounded-card border-[1.5px] border-accent bg-surface p-2.5" aria-label={T.BuildOwn.k27(number)}>
      <button type="button" aria-expanded onClick={onClose} className="flex min-h-8 items-center justify-between px-0.5 text-start">
        <span className="text-base font-bold">
          {T.BuildOwn.k26} {number} · {formatDay(day.date)} {shortDate(day.date)}
        </span>
        <ChevronUp size={18} aria-hidden="true" />
      </button>
      <DndContext sensors={sensors} accessibility={accessibility} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
        <SortableContext items={ids} strategy={verticalListSortingStrategy}>
          <div className="flex flex-col gap-1.5">
            {PARTS.map((p) => {
              const here = free.filter((s) => partOf(s.start) === p.id)
              const blocks = plans.filter((v) => partOf(fromMin(v.leave)) === p.id)
              return (
                <div key={p.id} className="flex flex-col gap-1.5">
                  <h3 className="mx-0.5 mt-1.5 flex items-center gap-1.5 text-[13px] font-bold text-muted">
                    {p.label}
                    <span className="text-xs font-medium">{p.hours}</span>
                    <span className="h-px flex-1 bg-border" aria-hidden="true" />
                  </h3>
                  {here.length > 0 && (
                    <ol className="flex flex-col gap-1.5">
                      {here.map((s) => (
                        <RouteCard key={s.id} stop={s} dayId={day.id} onTime={() => setTiming(s.id)} onRemove={() => dispatch({ type: 'removeStop', stopId: s.id })} />
                      ))}
                    </ol>
                  )}
                  {blocks.map((v) => (
                    <DayVisit key={v.visit.id} plan={v} day={day} onEdit={() => visitEditor.openVisit(v.visit)} />
                  ))}
                  {!here.length && !blocks.length ? <EmptyPart part={p.id} label={p.label} onOpen={() => setPicker({ part: p.id, tab: 'rec' })} /> : <PartEnd part={p.id} />}
                </div>
              )
            })}
          </div>
        </SortableContext>
      </DndContext>
      {moved && (
        <div role="status" className="flex items-center gap-2.5 rounded-2xl bg-text py-2 ps-3 pe-2 text-bg">
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="truncate text-sm font-semibold">
              <bdi>{moved.name}</bdi> {moved.action}
            </span>
            <span className="text-xs opacity-75">
              {T.BuildOwn.k25}{moved.from} {T.BuildOwn.k24}{moved.to}
            </span>
          </span>
          <button
            type="button"
            onClick={() => {
              dispatch({ type: 'setDayStops', dayId: day.id, stops: moved.before })
              setMoved(null)
            }}
            className="h-9 shrink-0 rounded-[11px] bg-bg px-3 text-sm font-semibold text-text"
          >
            {T.BuildOwn.k23}
          </button>
        </div>
      )}
      <div className="grid grid-cols-2 gap-1.5 pt-1">
        <button type="button" onClick={() => setPicker({ part: firstOpenPart(day), tab: 'rec' })} className="flex h-[46px] items-center justify-center gap-1.5 rounded-[13px] bg-accent text-sm font-semibold text-on-accent">
          <Sparkles size={15} aria-hidden="true" />
          {T.BuildOwn.k22}
        </button>
        <button type="button" onClick={() => setPicker({ part: firstOpenPart(day), tab: 'manual' })} className="flex h-[46px] items-center justify-center gap-1.5 rounded-[13px] border-[1.5px] border-accent text-sm font-semibold text-accent">
          <Plus size={15} aria-hidden="true" />
          {T.BuildOwn.k21}
        </button>
      </div>
      {picker && <RoutePicker day={day} number={number} near={near} initialPart={picker.part} initialTab={picker.tab} onClose={closePicker} />}
      {timingStop && (
        <StopTimeSheet
          key={timingStop.id}
          stop={timingStop}
          day={day}
          number={number}
          onClose={closeTiming}
          onSave={(stops) => {
            const now = stops.find((s) => s.id === timingStop.id)!
            dispatch({ type: 'setDayStops', dayId: day.id, stops })
            setTiming(null)
            notify({ name: timingStop.name, action: T.BuildOwn.k20, from: timingStop.start, to: now.start, before: day.stops })
          }}
        />
      )}
      {visitEditor.sheet}
    </section>
  )
}

/** The first part of the day that still has room */
const firstOpenPart = (day: Day): DayPart => {
  const open = PARTS.find((p) => !day.stops.some((s) => partOf(s.start) === p.id))
  return open?.id ?? PARTS.find((p) => nextInPart(day, p.id).free)?.id ?? 'evening'
}

/** An empty part of the day: tap to add, or drop a place here */
function EmptyPart({ part, label, onOpen }: { part: DayPart; label: string; onOpen: () => void }) {
  const { setNodeRef, isOver } = useDroppable({ id: `part:${part}` })
  return (
    <button
      ref={setNodeRef}
      type="button"
      onClick={onOpen}
      className={cx('h-[46px] rounded-[13px] border-[1.5px] border-dashed text-sm font-semibold text-accent-2', isOver ? 'border-accent bg-accent/12 text-accent' : 'border-accent-2/60 bg-accent-2/6')}
    >
      {isOver ? T.BuildOwn.k19(label) : part === 'morning' ? T.BuildOwn.k18 : part === 'noon' ? T.BuildOwn.k17 : T.BuildOwn.k16}
    </button>
  )
}

/** A thin target under a part's cards, for dropping a place at its end */
function PartEnd({ part }: { part: DayPart }) {
  const { setNodeRef, isOver, active } = useDroppable({ id: `part:${part}` })
  return <div ref={setNodeRef} aria-hidden="true" className={cx('rounded-lg transition-[height] duration-150', active ? 'h-7 border border-dashed border-border-strong' : 'h-0', isOver && 'border-accent bg-accent/12')} />
}

/** One place: photo, name, time, type, rating; tap for its full page */
function RouteCard({ stop, dayId, onTime, onRemove }: { stop: Stop; dayId: string; onTime: () => void; onRemove: () => void }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: stop.id })
  const manual = stop.info?.source === 'manual'
  const photo = usePlacePhoto(manual ? undefined : stop.name, stop.info?.image, stop)
  const [failed, setFailed] = useState(false)
  const google = stop.info?.source === 'google'
  const to = google && stop.kind === 'food' ? `/restaurant/${stop.info!.ref}/${dayId}` : `/place/${stop.id}`
  const type = manual ? (stop.info?.description ?? KIND_LABEL[stop.kind]) : KIND_LABEL[stop.kind]
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cx('flex min-h-[84px] items-stretch overflow-hidden rounded-2xl border border-border bg-surface', isDragging && 'relative z-10 border-2 border-accent shadow-[0_16px_32px_rgba(21,24,29,0.24)]')}
    >
      <div className="relative flex min-w-0 flex-1 items-center gap-2.5 p-1.5">
        <a href={href(to)} aria-label={T.BuildOwn.k15(stop.name)} className="absolute inset-0" />
        {photo && !failed ? (
          <img src={photo.src} alt="" loading="lazy" onError={() => setFailed(true)} className="size-[72px] shrink-0 rounded-xl object-cover" />
        ) : (
          <span className="size-[72px] shrink-0">
            <IconTile kind={stop.kind} size={72} />
          </span>
        )}
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <bdi className="truncate text-[15px] font-semibold">{stop.name}</bdi>
          <span className="flex min-w-0 items-center gap-1.5">
            <button type="button" onClick={onTime} aria-label={T.BuildOwn.k14(stop.name, stop.start, stop.end)} className="relative z-[1] inline-flex h-8 shrink-0 items-center gap-1 rounded-[9px] bg-accent/12 px-2 text-[13px] font-bold text-accent hover:bg-accent/20">
              <Clock size={13} aria-hidden="true" />
              {timeRange(stop.start, stop.end)}
            </button>
            {stop.kind === 'food' ? (
              <span className="truncate rounded-full bg-accent/12 px-1.5 py-px text-[11px] font-semibold text-accent">{T.BuildOwn.k13}</span>
            ) : stop.needsBooking && !stop.booked ? (
              <span className="truncate rounded-full bg-accent-2/12 px-1.5 py-px text-[11px] font-semibold text-accent-2">{T.BuildOwn.k12}</span>
            ) : null}
          </span>
          <span className="truncate text-xs text-muted">
            {stop.info?.rating ? (
              <>
                <b className="text-text">★ {stop.info.rating.toFixed(1)}</b>
                {stop.info.ratingCount ? ` (${stop.info.ratingCount.toLocaleString('en-US')})` : ''} ·{' '}
              </>
            ) : null}
            {type}
            {manual ? ` · ${stop.note ?? (hasLocation(stop) ? T.BuildOwn.k11 : T.BuildOwn.k10)}` : ''}
          </span>
        </span>
      </div>
      <span className="flex w-[38px] shrink-0 flex-col items-center justify-between border-s border-border py-1 text-muted">
        <button type="button" {...attributes} {...listeners} aria-label={T.BuildOwn.k9(stop.name)} className="flex h-9 w-9 cursor-grab touch-none items-center justify-center">
          <GripVertical size={16} aria-hidden="true" />
        </button>
        <button type="button" aria-label={T.BuildOwn.k8(stop.name)} onClick={onRemove} className="flex h-9 w-9 items-center justify-center hover:text-accent-2">
          <X size={16} aria-hidden="true" />
        </button>
      </span>
    </li>
  )
}

/** Paste a list (one place per line) and add each to the open day, using the first search match */
function PasteRoute({ dayId, dayLabel, near, onDone }: { dayId: string; dayLabel: string; near: Destination; onDone: () => void }) {
  const { dispatch } = useTrip()
  const [text, setText] = useState('')
  const [status, setStatus] = useState('')
  const running = useRef(false)
  const lines = text
    .split(/\n|,|·|;/)
    .map((l) => l.replace(/^\s*[-*•\d.)]+\s*/, '').trim())
    .filter((l) => l.length > 1)
  const run = async () => {
    if (running.current) return
    running.current = true
    const missed: string[] = []
    for (const [i, line] of lines.entries()) {
      setStatus(T.BuildOwn.k7(i + 1, lines.length, line))
      const hit = (await searchPlaces(line, near).catch(() => []))[0]
      if (hit) dispatch({ type: 'addPlace', dayId, place: hit })
      else missed.push(line)
    }
    running.current = false
    setStatus(missed.length ? T.BuildOwn.k6(missed.join(', ')) : '')
    if (!missed.length) onDone()
  }
  return (
    <div className="flex flex-col gap-2 rounded-card border border-border bg-surface p-3">
      <label htmlFor="paste-route" className="text-[13px] text-muted">
        {T.BuildOwn.k5}{dayLabel}
      </label>
      <textarea
        id="paste-route"
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={4}
        placeholder={T.BuildOwn.k4}
        className="rounded-xl border border-border-strong bg-surface p-3 text-sm outline-none focus:border-accent"
      />
      <div aria-live="polite" className="text-xs text-muted">
        {status}
      </div>
      <button type="button" disabled={!lines.length || running.current} onClick={run} className="h-11 rounded-xl bg-accent text-sm font-semibold text-on-accent disabled:opacity-40">
        {lines.length ? T.BuildOwn.k51(lines.length === 1 ? T.BuildOwn.k3 : T.BuildOwn.k2(lines.length)) : T.BuildOwn.k1}
      </button>
    </div>
  )
}
