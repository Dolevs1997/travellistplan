import { Fragment, useEffect, useState } from 'react'
import { ArrowLeft, ChevronLeft, ChevronRight, Clock, Coffee, Footprints, Info, MapPin, Minus, Plus, Route, TrainFront, Trash2, X, Zap } from 'lucide-react'
import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core'
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { AddCity, Chip, RoundStepper } from '../components/TripFields'
import FlightsStep from '../components/FlightsStep'
import { addDestination, countryInTrip, removeCity, setCityNights } from '../data/countryLegs'
import { DEFAULT_FLIGHTS } from '../data/flightPlan'
import { useVisitEditor } from '../components/VisitParts'
import { visitBetween, visitsWithReplacedLeg, visitsWithoutLeg } from '../data/visits'
import { useCityPhoto } from '../data/cityPhoto'
import { transferOptions } from '../data/transport'
import { estimateFlight } from '../data/flightEstimate'
import { IconButton, cx } from '../components/ui'
import {
  INTERESTS,
  LOCAL_TRANSPORT,
  PACE_HINT,
  PACE_LABEL,
  TIER_LABEL,
  addDays,
  emptyBrief,
  endDateOf,
  estimate,
  legsWithNights,
  money,
  skeletonOps,
  totalNights,
  travelers,
} from '../data/brief'
import { MAX_TRIP_DAYS, isoInDays, shortDate, tripLength } from '../data/helpers'
import type { Destination, TripBrief } from '../data/types'
import { useTrip } from '../state/TripStore'
import { navigate } from '../router'
import { DIR, LOCALE, T, tv } from '../i18n'

/**
 * New trip, five steps: where, who, when, how, how much. The answers become a brief that either goes to the
 * trip with the route and dates.
 */

export const WIZARD_KEY = 'trip-planner:wizard'

const STEPS = [T.TripWizard.k120, T.TripWizard.k119, T.TripWizard.k118, T.TripWizard.k117, T.TripWizard.k7]

interface Draft {
  brief: TripBrief
  step: number
}

/**
 * The first step whose answer isn't valid (yet), or the step count when all are. The wizard never
 * goes past it: not when resuming a saved draft (its dates may have passed since), and not on finish.
 */
function firstInvalidStep(b: TripBrief, today: string) {
  if (!b.legs.length || totalNights(b) + 1 > MAX_TRIP_DAYS) return 0
  const end = endDateOf(b)
  const days = b.start && end ? tripLength(b.start, end) : 0
  if (!b.start || b.start < today || days <= 0 || days > MAX_TRIP_DAYS) return 1
  return STEPS.length
}

export function loadDraft(): Draft {
  try {
    const raw = localStorage.getItem(WIZARD_KEY)
    if (raw) {
      const d = JSON.parse(raw) as Draft
      if (d?.brief && typeof d.step === 'number') {
        const brief = { ...emptyBrief(), ...d.brief }
        return { brief, step: Math.min(Math.max(d.step, 0), firstInvalidStep(brief, isoInDays(0)), STEPS.length - 1) }
      }
    }
  } catch {
    /* ignore */
  }
  return { brief: emptyBrief(), step: 0 }
}

export function saveDraft(d: Draft) {
  try {
    localStorage.setItem(WIZARD_KEY, JSON.stringify(d))
  } catch {
    /* ignore */
  }
}

export const clearDraft = () => {
  try {
    localStorage.removeItem(WIZARD_KEY)
  } catch {
    /* ignore */
  }
}

/** Home: start the wizard, optionally with a destination already chosen */
export function startWizard(destination?: Destination, mustSee?: { id: string; name: string }) {
  const d = loadDraft()
  const brief = destination
    ? {
        ...d.brief,
        legs: [{ destination, nights: 3 }],
        multi: true,
        transfers: [],
        mustSee: mustSee ? [mustSee.name] : [],
        mustSeeIds: mustSee ? [mustSee.id] : [],
      }
    : d.brief
  saveDraft({ brief, step: destination ? 0 : d.step })
  navigate('/new')
}

export default function TripWizard() {
  const { dispatch } = useTrip()
  const [{ brief, step }, setDraft] = useState<Draft>(loadDraft)
  const today = isoInDays(0)

  useEffect(() => {
    saveDraft({ brief, step })
  }, [brief, step])
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [step])

  const patch = (p: Partial<TripBrief>) => setDraft((d) => ({ ...d, brief: { ...d.brief, ...p } }))
  const go = (n: number) => setDraft((d) => ({ ...d, step: n }))

  const end = endDateOf(brief)
  const days = brief.start && end ? tripLength(brief.start, end) : 0
  const invalid = firstInvalidStep(brief, today)
  const datesOk = invalid > 1
  const ready = invalid > step
  const who = T.TripWizard.k123(brief.adults, brief.children.length ? T.TripWizard.k116(brief.children.length) : '')
  const where = brief.legs.map((l) => l.destination.name).join(T.TripWizard.k115)
  // What's chosen so far, in the header's middle (step 1 just says "new trip")
  const headline =
    step === 0 || !where
      ? T.TripWizard.k114
      : step === 1
        ? `${where} · ${who}`
        : step === 2
          ? `${brief.start ? `${shortDate(brief.start)} – ${shortDate(end)}` : where} · ${who}`
          : T.TripWizard.k122(PACE_LABEL[brief.pace], brief.interests.length ? ` · ${brief.interests.length === 1 ? T.TripWizard.k113 : T.TripWizard.k112(brief.interests.length)}` : '')
  const visitCount = brief.visits?.length ?? 0
  const placesText = visitCount
    ? `${brief.legs.length === 1 ? T.TripWizard.k111 : T.TripWizard.k110(brief.legs.length)} · ${visitCount === 1 ? T.TripWizard.k109 : T.TripWizard.k108(visitCount)}`
    : brief.legs.length === 1
      ? T.TripWizard.k107
      : T.TripWizard.k106(brief.legs.length)
  const footerSummary = T.TripWizard.k105(placesText, totalNights(brief), who)

  const back = () => (step === 0 ? navigate('/') : go(step - 1))

  /** Creates the trip with the route and dates from the answers, then builds its days around the flights */
  const finish = () => {
    // A step before this one went stale (e.g. the dates passed while the wizard was open): go back to it
    if (invalid < STEPS.length) return go(invalid)
    const b: TripBrief = { ...brief, flights: brief.flights ?? DEFAULT_FLIGHTS, lodgingMode: brief.lodgingMode ?? 'suggest' }
    dispatch({ type: 'createTrip', id: `trip-${Date.now().toString(36)}` })
    dispatch({ type: 'setBrief', brief: b })
    dispatch({ type: 'applyPlan', ops: skeletonOps(b), newTripId: '' })
    // Places already booked become the trip's lodging, for the dates of their city
    if (b.lodgingMode === 'booked') {
      let nights = 0
      legsWithNights(b).forEach((leg, i) => {
        const stay = b.bookedStays?.[i]
        const checkIn = addDays(b.start, nights)
        nights += leg.nights
        if (stay)
          dispatch({
            type: 'addLodging',
            item: { id: `lodging-${Date.now().toString(36)}-${i}`, name: stay.name, area: stay.address, checkIn, checkOut: addDays(b.start, nights), lat: stay.lat, lng: stay.lng, kind: 'hotel' },
          })
      })
    }
    clearDraft()
    navigate(b.selfBuild ? '/build' : '/building')
  }

  /** "I already have a route": create the trip from the cities so far and go straight to editing it */
  const startSelfBuild = () => {
    if (!brief.legs.length) return
    // No dates yet: start two weeks from today; the edit screen changes it
    const start = brief.start && brief.start > today ? brief.start : addDays(today, 14)
    const b: TripBrief = { ...brief, multi: true, selfBuild: true, start, end: addDays(start, totalNights(brief)) }
    dispatch({ type: 'createTrip', id: `trip-${Date.now().toString(36)}` })
    dispatch({ type: 'setBrief', brief: b })
    dispatch({ type: 'applyPlan', ops: skeletonOps(b), newTripId: '' })
    clearDraft()
    navigate('/edit')
  }

  return (
    <div className="mx-auto flex min-h-full max-w-[560px] flex-col pb-[130px]">
      <header className="flex flex-col gap-4 px-5 pt-4">
        <div className="flex items-center justify-between gap-3">
          <IconButton label={T.TripWizard.k104} onClick={() => navigate('/')}>
            <X size={20} aria-hidden="true" />
          </IconButton>
          <span className="min-w-0 truncate text-center text-[15px] font-semibold">{headline}</span>
          <span className="w-11 text-start text-[13px] text-muted" aria-hidden="true" dir="ltr">
            {step + 1}/{STEPS.length}
          </span>
        </div>
        <ol className="grid grid-cols-5 gap-1.5" aria-label={T.TripWizard.k103(step + 1, STEPS.length, STEPS[step])}>
          {STEPS.map((label, i) => (
            <li key={label} aria-current={i === step ? 'step' : undefined} className={cx('h-1 rounded-full', i <= step ? 'bg-accent' : 'bg-border-strong')}>
              <span className="sr-only">
                {label}
                {i < step && T.TripWizard.k102}
              </span>
            </li>
          ))}
        </ol>
      </header>

      <main className="flex flex-col gap-4 px-5 pt-4">
        {step === 0 && <WhereStep brief={brief} patch={patch} onSelfBuild={startSelfBuild} />}
        {step === 1 && <WhenStep brief={brief} patch={patch} end={end} days={days} today={today} />}
        {step === 2 && <HowStep brief={brief} patch={patch} />}
        {step === 3 && <BudgetStep brief={brief} patch={patch} />}
        {step === 4 && <FlightsStep brief={brief} patch={patch} end={end} />}
      </main>

      <div className="fixed inset-x-0 bottom-0 z-20 mx-auto flex max-w-[560px] flex-col gap-2 border-t border-border bg-surface px-5 pt-3.5 pb-[max(20px,env(safe-area-inset-bottom))]">
        {step === 0 && brief.legs.length > 0 && <span className="text-center text-[13px] text-muted">{footerSummary}</span>}
        {step === 1 && brief.start && (
          <div className="flex items-center justify-between text-[14px]">
            <span className="font-semibold">
              {brief.monthOnly ? T.TripWizard.k101(shortDate(brief.start)) : `${shortDate(brief.start)} – ${shortDate(end)}`} · {totalNights(brief)} {T.TripWizard.k100}
            </span>
            <span className="text-muted">
              {T.TripWizard.k99} <strong className="font-semibold text-accent">₪{brief.flightPerPerson ?? 0}</strong> {T.TripWizard.k43}
            </span>
          </div>
        )}
        <div className="flex gap-2">
          {step > 0 && (
            <IconButton label={T.TripWizard.k98} onClick={back} className="!size-[52px] !rounded-2xl">
              <ChevronRight size={22} aria-hidden="true" />
            </IconButton>
          )}
          {step === STEPS.length - 1 ? (
            <button type="button" onClick={finish} className="flex h-[52px] flex-1 items-center justify-center gap-2 rounded-2xl bg-accent text-[16px] font-semibold text-on-accent shadow-[0_10px_24px_var(--glow-accent)]">
              {T.TripWizard.k97}
              <ArrowLeft size={20} aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              disabled={!ready}
              onClick={() => go(step + 1)}
              className="flex h-[52px] flex-1 items-center justify-center gap-2 rounded-2xl bg-accent text-[16px] font-semibold text-on-accent transition-opacity duration-200 ease-out disabled:opacity-40"
            >
              {step === 0 ? (ready ? T.TripWizard.k96 : brief.legs.length ? T.TripWizard.k95 : T.TripWizard.k94) : step === 1 && !datesOk ? T.TripWizard.k93 : step === 2 ? T.TripWizard.k92 : step === 3 ? T.TripWizard.k91 : T.TripWizard.k90}
              {ready && <ArrowLeft size={20} aria-hidden="true" />}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

type StepProps = { brief: TripBrief; patch: (p: Partial<TripBrief>) => void }


const toggleIn = (list: string[], v: string) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v])

/**
 * Props for each option of a radio group (WAI-ARIA APG radio pattern): one Tab stop (the checked option),
 * and the arrow keys check and focus the next or previous option. Left and right follow the reading direction.
 */
function radioKeys<V>(options: readonly V[], value: V, onChange: (v: V) => void) {
  const forward = DIR === 'rtl' ? 'ArrowLeft' : 'ArrowRight'
  const back = DIR === 'rtl' ? 'ArrowRight' : 'ArrowLeft'
  return (o: V) => ({
    role: 'radio' as const,
    'aria-checked': o === value,
    tabIndex: o === value ? 0 : -1,
    onClick: () => onChange(o),
    onKeyDown: (e: React.KeyboardEvent<HTMLElement>) => {
      const step = e.key === 'ArrowDown' || e.key === forward ? 1 : e.key === 'ArrowUp' || e.key === back ? -1 : 0
      if (!step) return
      e.preventDefault()
      const at = (options.indexOf(o) + step + options.length) % options.length
      onChange(options[at])
      const radios = e.currentTarget.closest('[role="radiogroup"]')?.querySelectorAll<HTMLElement>('[role="radio"]')
      radios?.[at]?.focus()
    },
  })
}

/* ---------- 1. where and who ---------- */

function WhereStep({ brief, patch, onSelfBuild }: StepProps & { onSelfBuild: () => void }) {
  const [adding, setAdding] = useState(false)
  const [openTransfer, setOpenTransfer] = useState<number | null>(null)
  const legs = brief.legs
  const transfers = brief.transfers ?? []

  // Every change to the route keeps nights-based dates (the return date follows the nights)
  const legsPatch = (next: TripBrief['legs'], nextTransfers = transfers): Partial<TripBrief> => ({
    legs: next,
    multi: true,
    transfers: nextTransfers.slice(0, Math.max(0, next.length - 1)),
    intercity: [...new Set(nextTransfers.filter(Boolean))],
  })
  const setLegs = (next: TripBrief['legs'], nextTransfers = transfers) => patch(legsPatch(next, nextTransfers))

  const [joined, setJoined] = useState<{ text: string; sub: string; before: Pick<TripBrief, 'legs' | 'transfers'> } | null>(null)
  const addLeg = (d: Destination) => {
    if (!legs.some((l) => l.destination.id === d.id)) {
      const r = addDestination(legs, transfers, d)
      setLegs(r.legs, r.transfers)
      const j = r.joined
      setJoined(
        j
          ? {
              text: T.TripWizard.k126(d.name, j.country.name),
              sub: j.replaced ? T.TripWizard.k128(j.country.name, j.nights) : j.from ? T.TripWizard.k127(j.nights, j.from) : T.TripWizard.k132,
              before: { legs, transfers },
            }
          : null,
      )
    }
    setAdding(false)
  }
  const setNights = (i: number, n: number) => setLegs(setCityNights(legs, i, n))
  const removeLeg = (i: number) => {
    const asCountry = removeCity(legs, i)
    if (asCountry) {
      // The city's nights stay in its country. Its visits move with them: to the neighbouring city that
      // took the nights, or to the country when it was the country's only city
      const gone = asCountry.length < legs.length
      const heir = gone ? asCountry.find((l) => l.nights !== legs.find((o) => o.destination.id === l.destination.id)?.nights)?.destination : legs[i].inCountry
      const goneId = legs[i].destination.id
      const visits = !heir
        ? visitsWithoutLeg(brief, i)
        : gone // a different city now: its day inside the city starts over, as when a leg is removed
          ? (brief.visits ?? []).map((v) => (v.afterId === goneId ? { ...v, afterId: heir.id, dayShift: undefined } : v))
          : visitsWithReplacedLeg(brief, i, heir)
      patch({ ...legsPatch(asCountry, gone ? transfers.filter((_, k) => k !== Math.max(0, i - 1)) : transfers), visits })
      return
    }
    const next = legs.filter((_, k) => k !== i)
    patch({ ...legsPatch(next, transfers.filter((_, k) => k !== Math.max(0, i - 1))), visits: next.length ? visitsWithoutLeg(brief, i) : [] })
  }
  const visitsUi = useVisitEditor(brief, patch)
  const setTransfer = (i: number, mode: string) => {
    const next = [...transfers]
    next[i] = mode
    setLegs(legs, next)
    setOpenTransfer(null)
  }
  const setKids = (n: number) => patch({ children: Array.from({ length: n }, (_, i) => brief.children[i] ?? 7) })
  const setAdults = (adults: number) => patch({ adults, rooms: Math.max(1, Math.ceil(adults / 2)) })

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { delay: 180, tolerance: 6 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }))
  const ids = legs.map((l) => l.destination.id)
  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return
    setLegs(arrayMove(legs, ids.indexOf(String(active.id)), ids.indexOf(String(over.id))))
  }

  return (
    <>
      <div className="flex flex-col gap-1.5">
        <h1 className="text-[28px] leading-tight font-bold">{T.TripWizard.k89}</h1>
        <p className="text-[15px] leading-[1.45] text-muted">{T.TripWizard.k88}</p>
      </div>

      <button
        type="button"
        disabled={!legs.length}
        onClick={onSelfBuild}
        className="flex items-center gap-3 rounded-2xl bg-accent/12 px-3.5 py-2.5 text-start text-accent transition-colors duration-200 ease-out hover:bg-accent/16 disabled:opacity-60"
      >
        <Route size={20} aria-hidden="true" />
        <span className="flex flex-1 flex-col gap-px">
          <span className="text-[15px] font-semibold">{T.TripWizard.k87}</span>
          <span className="text-xs">{legs.length ? T.TripWizard.k86 : T.TripWizard.k85}</span>
        </span>
        <ChevronLeft size={18} aria-hidden="true" />
      </button>

      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
        <SortableContext items={ids} strategy={verticalListSortingStrategy}>
          <ol className="flex flex-col gap-2" aria-label={T.TripWizard.k84}>
            {legs.map((leg, i) => (
              <Fragment key={leg.destination.id}>
                {i > 0 && !visitBetween(brief, legs[i - 1].destination.id, leg.destination.name) && (
                  <li>
                    <button
                      type="button"
                      aria-expanded={openTransfer === i - 1}
                      onClick={() => setOpenTransfer(openTransfer === i - 1 ? null : i - 1)}
                      className="mx-[26px] flex h-9 w-[calc(100%-52px)] items-center gap-2 border-s-2 border-dashed border-accent/40 ps-3 text-start text-[13px] font-medium text-accent"
                    >
                      <TrainFront size={16} aria-hidden="true" />
                      <span className="flex-1">{transfers[i - 1] ? T.TripWizard.k83(tv(transfers[i - 1])) : T.TripWizard.k82}</span>
                      <span className="font-semibold">{transfers[i - 1] ? T.TripWizard.k81 : T.TripWizard.k80}</span>
                    </button>
                    {openTransfer === i - 1 && (
                      <div className="flex flex-wrap gap-2 px-[26px] pt-1 pb-2" role="group" aria-label={T.TripWizard.k79(legs[i - 1].destination.name, leg.destination.name)}>
                        {transferOptions(legs[i - 1].destination, leg.destination).map(({ mode: m }) => (
                          <Chip key={m} small on={transfers[i - 1] === m} onClick={() => setTransfer(i - 1, m)}>
                            {tv(m)}
                          </Chip>
                        ))}
                      </div>
                    )}
                  </li>
                )}
                {leg.inCountry && legs[i - 1]?.inCountry?.id !== leg.inCountry.id && (
                  <CountryHeader
                    country={leg.inCountry}
                    cities={legs.filter((l) => l.inCountry?.id === leg.inCountry!.id)}
                    onNights={(delta) => {
                      // The country's total changes on its last city
                      let last = i
                      while (legs[last + 1]?.inCountry?.id === leg.inCountry!.id) last++
                      if (legs[last].nights + delta >= 1) setLegs(legs.map((l, k) => (k === last ? { ...l, nights: l.nights + delta } : l)))
                    }}
                  />
                )}
                <LegRow leg={leg} inGroup={!!leg.inCountry} onNights={(n) => setNights(i, n)} onRemove={() => removeLeg(i)} onToVisit={i > 0 && !leg.inCountry ? () => visitsUi.convertLeg(i) : undefined} />
                {leg.inCountry && legs[i + 1]?.inCountry?.id !== leg.inCountry.id && (
                  <li>
                    <button type="button" onClick={() => setAdding(true)} className="ms-3 flex h-10 items-center gap-2 border-s-2 border-accent/40 ps-3 text-sm font-semibold text-accent">
                      <Plus size={16} aria-hidden="true" />
                      {T.TripWizard.k130(leg.inCountry.name)}
                    </button>
                  </li>
                )}
                {visitsUi.cardsAfter(leg.destination.id)}
              </Fragment>
            ))}
            <li>
              {adding || legs.length === 0 ? (
                <AddCity onPick={addLeg} onCancel={legs.length ? () => setAdding(false) : undefined} autoFocus={adding} skip={ids} insideOf={(d) => countryInTrip(legs, d)} />
              ) : (
                <button
                  type="button"
                  onClick={() => setAdding(true)}
                  className="flex h-[52px] w-full items-center gap-2.5 rounded-card border-[1.5px] border-dashed border-border-strong px-4 text-[15px] text-muted"
                >
                  <Plus size={20} className="text-accent" strokeWidth={2.25} aria-hidden="true" />
                  {T.TripWizard.k78}
                </button>
              )}
            </li>
            {legs.length > 0 && <li>{visitsUi.adder}</li>}
          </ol>
        </SortableContext>
      </DndContext>
      {visitsUi.sheet}
      {joined && (
        <div role="status" className="flex items-center gap-2.5 rounded-2xl bg-text py-2.5 ps-3.5 pe-2 text-bg">
          <span className="flex min-w-0 flex-1 flex-col gap-px">
            <span className="text-sm font-semibold">{joined.text}</span>
            <span className="text-xs opacity-75">{joined.sub}</span>
          </span>
          <button
            type="button"
            onClick={() => {
              setLegs(joined.before.legs, joined.before.transfers ?? [])
              setJoined(null)
            }}
            className="h-9 shrink-0 rounded-[11px] bg-bg px-3 text-sm font-semibold text-text"
          >
            {T.TripWizard.k131}
          </button>
        </div>
      )}

      {totalNights(brief) + 1 > MAX_TRIP_DAYS && (
        <p role="alert" className="rounded-card border border-dashed border-accent-2 bg-accent-2/6 px-3 py-2 text-[13px] text-accent-2">
          {T.TripWizard.k32} {MAX_TRIP_DAYS} {T.TripWizard.k77}
        </p>
      )}

      <section className="rounded-[20px] border border-border bg-surface px-3.5 py-1">
        <h2 className="mt-3 mb-1 text-base font-semibold">{T.TripWizard.k76}</h2>
        <div className="flex items-center justify-between border-b border-border py-2">
          <div className="flex flex-col gap-0.5">
            <span className="text-[15px] font-medium">{T.TripWizard.k75}</span>
            <span className="text-xs text-muted">{T.TripWizard.k74}</span>
          </div>
          <RoundStepper value={brief.adults} min={1} max={12} label={T.TripWizard.k73} onChange={setAdults} />
        </div>
        <div className="flex items-center justify-between pt-2 pb-2.5">
          <div className="flex flex-col gap-0.5">
            <span className="text-[15px] font-medium">{T.TripWizard.k72}</span>
            <span className="text-xs text-muted">{T.TripWizard.k71}</span>
          </div>
          <RoundStepper value={brief.children.length} min={0} max={8} label={T.TripWizard.k70} onChange={setKids} />
        </div>
      </section>
    </>
  )
}

/** A country whose cities share its nights: its name, how many cities, and the total (changes the trip's length) */
function CountryHeader({ country, cities, onNights }: { country: Destination; cities: TripBrief['legs']; onNights: (delta: number) => void }) {
  const total = cities.reduce((n, l) => n + l.nights, 0)
  const small = 'flex size-9 items-center justify-center rounded-full bg-raised text-text transition-opacity duration-200 ease-out disabled:opacity-35'
  return (
    <li className="mt-1 flex flex-col gap-1 rounded-card border-[1.5px] border-accent bg-accent/6 px-3 py-2.5">
      <div className="flex items-center gap-2.5">
        <span className="flex min-w-0 flex-1 flex-col gap-px">
          <span className="truncate text-base font-bold">{country.name}</span>
          <span className="text-xs text-muted">{cities.length === 1 ? T.TripWizard.k129 : T.TripWizard.k106(cities.length)}</span>
        </span>
        <div className="flex items-center gap-1" role="group" aria-label={T.TripWizard.k67(country.name)}>
          <button type="button" aria-label={T.TripWizard.k63(country.name)} disabled={total <= cities.length} onClick={() => onNights(-1)} className={small}>
            <Minus size={16} aria-hidden="true" />
          </button>
          <span className="min-w-11 text-center text-sm font-semibold" aria-live="polite">
            {T.TripWizard.k61(total)}
          </span>
          <button type="button" aria-label={T.TripWizard.k60(country.name)} onClick={() => onNights(1)} className={small}>
            <Plus size={16} aria-hidden="true" />
          </button>
        </div>
      </div>
      {cities.length > 1 && <span className="text-xs leading-relaxed text-muted">{T.TripWizard.k133}</span>}
    </li>
  )
}

/** One destination: photo, name, and a nights counter; drag the row to reorder. At one night the minus removes it. */
function LegRow({ leg, inGroup, onNights, onRemove, onToVisit }: { leg: TripBrief['legs'][number]; inGroup?: boolean; onNights: (n: number) => void; onRemove: () => void; onToVisit?: () => void }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: leg.destination.id })
  const photo = useCityPhoto(leg.destination)
  const [failed, setFailed] = useState(false)
  const name = leg.destination.name
  const small = 'flex size-9 items-center justify-center rounded-full bg-raised text-text transition-opacity duration-200 ease-out disabled:opacity-35'
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cx('flex items-center gap-2.5 rounded-card border border-border bg-surface p-2', inGroup && 'ms-3', isDragging && 'relative z-10 shadow-[var(--float-shadow)]')}
    >
      <span {...attributes} {...listeners} aria-label={T.TripWizard.k69(name)} className="flex shrink-0 cursor-grab touch-none items-center gap-2.5 rounded-tile">
        {photo && !failed ? (
          <img src={photo.src} alt="" onError={() => setFailed(true)} className="size-[52px] rounded-tile object-cover" />
        ) : (
          <span className="flex size-[52px] items-center justify-center rounded-tile bg-water text-accent" aria-hidden="true">
            <MapPin size={22} />
          </span>
        )}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="truncate text-base font-semibold">{name}</span>
        <span className="truncate text-xs text-muted">{leg.destination.kind === 'country' ? T.TripWizard.k68 : leg.destination.country}</span>
      </span>
      <div className="flex items-center gap-1" role="group" aria-label={T.TripWizard.k67(name)}>
        {leg.nights <= 1 && onToVisit ? (
          <button type="button" aria-label={T.TripWizard.k66(name)} title={T.TripWizard.k65} onClick={onToVisit} className={cx(small, 'text-accent-2')}>
            <Clock size={16} aria-hidden="true" />
          </button>
        ) : leg.nights <= 1 ? (
          <button type="button" aria-label={T.TripWizard.k64(name)} onClick={onRemove} className={cx(small, 'text-accent-2')}>
            <Trash2 size={16} aria-hidden="true" />
          </button>
        ) : (
          <button type="button" aria-label={T.TripWizard.k63(name)} onClick={() => onNights(leg.nights - 1)} className={small}>
            <Minus size={16} aria-hidden="true" />
          </button>
        )}
        <span className="min-w-11 text-center text-sm font-semibold" aria-live="polite">
          {leg.nights === 1 ? T.TripWizard.k62 : T.TripWizard.k61(leg.nights)}
        </span>
        <button type="button" aria-label={T.TripWizard.k60(name)} disabled={leg.nights >= 30} onClick={() => onNights(leg.nights + 1)} className={small}>
          <Plus size={16} aria-hidden="true" />
        </button>
      </div>
    </li>
  )
}

/* ---------- 2. when ---------- */

const WEEKDAYS = [T.TripWizard.k59, T.TripWizard.k58, T.TripWizard.k57, T.TripWizard.k56, T.TripWizard.k55, T.TripWizard.k54, T.TripWizard.k53]
const monthTitle = (ym: string) => new Intl.DateTimeFormat(LOCALE, { month: 'long', year: 'numeric' }).format(new Date(`${ym}-01T12:00:00`))
const shiftMonth = (ym: string, n: number) => addDays(`${ym}-15`, n * 30).slice(0, 7)
const monthDays = (ym: string) => {
  const first = new Date(`${ym}-01T12:00:00`)
  const count = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate()
  return { lead: first.getDay(), dates: Array.from({ length: count }, (_, i) => `${ym}-${String(i + 1).padStart(2, '0')}`) }
}

function WhenStep({ brief, patch, end, days, today }: StepProps & { end: string; days: number; today: string }) {
  const dest = brief.legs[0]?.destination
  const nights = totalNights(brief)
  const [view, setView] = useState((brief.start || addDays(today, 1)).slice(0, 7))
  const { lead, dates } = monthDays(view)
  const price = (iso: string) => (dest ? estimateFlight(dest, iso, today) : 0)

  // The cheapest quarter of this month's bookable days get the teal "cheap" price
  const bookable = dates.filter((d) => d > today)
  const sorted = bookable.map(price).sort((a, b) => a - b)
  const cheapLine = sorted[Math.floor(sorted.length / 4)] ?? 0

  const pick = (iso: string) => patch({ start: iso, end: addDays(iso, nights), monthOnly: false, flightPerPerson: price(iso) })
  // Flexible: the month's cheapest day stands in until exact dates are chosen
  const pickMonth = (ym: string) => {
    const options = monthDays(ym).dates.filter((d) => d > today)
    if (!options.length) return
    const best = options.reduce((a, b) => (price(b) < price(a) ? b : a))
    patch({ start: best, end: addDays(best, nights), monthOnly: true, flightPerPerson: price(best) })
  }
  const months = Array.from({ length: 6 }, (_, i) => shiftMonth(addDays(today, 1).slice(0, 7), i))
  const inTrip = (iso: string) => !!brief.start && iso > brief.start && iso <= end
  const dateMode = radioKeys([false, true] as const, brief.monthOnly, (monthOnly) => patch({ monthOnly }))

  return (
    <>
      <div className="flex flex-col gap-1.5">
        <h1 className="text-[28px] leading-tight font-bold">{T.TripWizard.k52}</h1>
        <p className="text-[15px] leading-[1.45] text-muted">
          {T.TripWizard.k51} {nights === 1 ? T.TripWizard.k50 : T.TripWizard.k49(nights)}.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-1 rounded-tile bg-raised p-1" role="radiogroup" aria-label={T.TripWizard.k48}>
        {[
          { id: false, label: T.TripWizard.k47 },
          { id: true, label: T.TripWizard.k46 },
        ].map((o) => (
          <button
            key={o.label}
            type="button"
            {...dateMode(o.id)}
            className={cx(
              'h-10 rounded-[11px] text-[14px] transition-colors duration-200 ease-out',
              brief.monthOnly === o.id ? 'bg-surface font-semibold text-text shadow-[0_1px_3px_rgba(21,24,29,0.1)]' : 'font-medium text-muted',
            )}
          >
            {o.label}
          </button>
        ))}
      </div>

      {brief.monthOnly ? (
        <ul className="grid grid-cols-2 gap-2" aria-label={T.TripWizard.k45}>
          {months.map((ym) => {
            const options = monthDays(ym).dates.filter((d) => d > today)
            const from = options.length ? Math.min(...options.map(price)) : 0
            const on = brief.start.slice(0, 7) === ym
            return (
              <li key={ym}>
                <button
                  type="button"
                  aria-pressed={on}
                  onClick={() => pickMonth(ym)}
                  className={cx('flex w-full flex-col items-start gap-0.5 rounded-card border px-4 py-3 text-start', on ? 'border-accent bg-accent text-on-accent' : 'border-border bg-surface')}
                >
                  <span className="text-[15px] font-semibold">{monthTitle(ym)}</span>
                  <span className={cx('text-xs', on ? 'text-on-accent/85' : 'text-muted')}>{T.TripWizard.k44}{from} {T.TripWizard.k43}</span>
                </button>
              </li>
            )
          })}
        </ul>
      ) : (
        <section className="flex flex-col gap-2 rounded-[20px] border border-border bg-surface px-2.5 py-3" aria-label={T.TripWizard.k42}>
          <div className="flex items-center justify-between px-1">
            <h2 className="text-[17px] font-semibold">{monthTitle(view)}</h2>
            <div className="flex gap-1">
              <button
                type="button"
                aria-label={T.TripWizard.k41}
                disabled={view <= today.slice(0, 7)}
                onClick={() => setView(shiftMonth(view, -1))}
                className="flex size-11 items-center justify-center rounded-full border border-border-strong bg-surface disabled:opacity-35"
              >
                <ChevronRight size={18} aria-hidden="true" />
              </button>
              <button type="button" aria-label={T.TripWizard.k40} onClick={() => setView(shiftMonth(view, 1))} className="flex size-11 items-center justify-center rounded-full border border-border-strong bg-surface">
                <ChevronLeft size={18} aria-hidden="true" />
              </button>
            </div>
          </div>
          <div aria-hidden="true" className="grid grid-cols-7 gap-0.5 text-center text-xs text-muted">
            {WEEKDAYS.map((d) => (
              <span key={d}>{d}</span>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-0.5">
            {Array.from({ length: lead }, (_, i) => (
              <span key={`lead-${i}`} />
            ))}
            {dates.map((iso) => {
              const day = Number(iso.slice(8))
              if (iso <= today) {
                return (
                  <button key={iso} type="button" disabled aria-label={T.TripWizard.k39(day)} className="h-[50px] rounded-xl text-[15px] text-border-strong">
                    {day}
                  </button>
                )
              }
              const p = price(iso)
              const start = iso === brief.start
              const within = inTrip(iso)
              const cheap = p <= cheapLine
              return (
                <button
                  key={iso}
                  type="button"
                  aria-pressed={start}
                  aria-label={T.TripWizard.k121(day, monthTitle(view), p, cheap ? T.TripWizard.k38 : '', start ? T.TripWizard.k37 : within ? T.TripWizard.k36 : '')}
                  onClick={() => pick(iso)}
                  className={cx(
                    'flex h-[50px] flex-col items-center justify-center gap-px rounded-xl transition-colors duration-200 ease-out',
                    start ? 'bg-accent text-on-accent' : within ? 'bg-accent/12' : 'hover:bg-raised',
                  )}
                >
                  <span className="text-[15px] font-semibold">{day}</span>
                  <span className={cx('text-[10px]', start ? 'font-medium text-on-accent/85' : cheap ? 'font-semibold text-accent' : 'font-medium text-muted')}>₪{p}</span>
                </button>
              )
            })}
          </div>
          <div className="flex items-center gap-3.5 px-1 pt-1 text-xs text-muted">
            <span className="flex items-center gap-1.5">
              <span className="font-bold text-accent">₪</span>{T.TripWizard.k35}
            </span>
            <span className="flex items-center gap-1.5">
              <span className="size-3.5 rounded bg-accent/12" />
              {T.TripWizard.k34}
            </span>
          </div>
        </section>
      )}

      <p className="text-xs leading-relaxed text-muted">{T.TripWizard.k33}</p>
      {brief.start && days > MAX_TRIP_DAYS && (
        <p role="alert" className="rounded-card border border-dashed border-accent-2 bg-accent-2/6 px-3 py-2 text-[13px] text-accent-2">
          {T.TripWizard.k32} {MAX_TRIP_DAYS} {T.TripWizard.k31}
        </p>
      )}
    </>
  )
}

/* ---------- 3. how ---------- */

const PACE_ICON = { relaxed: Coffee, balanced: Footprints, packed: Zap } as const

function HowStep({ brief, patch }: StepProps) {
  const transport = brief.localTransport[0] ?? LOCAL_TRANSPORT[0]
  const heading = 'text-[14px] font-semibold text-muted'
  const PACES = ['relaxed', 'balanced', 'packed'] as const
  const pace = radioKeys(PACES, brief.pace, (p) => patch({ pace: p }))
  const transportRadio = radioKeys(LOCAL_TRANSPORT, transport, (t) => patch({ localTransport: [t] }))
  return (
    <>
      <div className="flex flex-col gap-1.5">
        <h1 className="text-[28px] leading-tight font-bold">{T.TripWizard.k30}</h1>
        <p className="text-[15px] leading-[1.45] text-muted">{T.TripWizard.k29}</p>
      </div>

      <section className="flex flex-col gap-2">
        <h2 className={heading}>{T.TripWizard.k28}</h2>
        <div role="radiogroup" aria-label={T.TripWizard.k27} className="grid grid-cols-3 gap-2">
          {PACES.map((p) => {
            const on = brief.pace === p
            const Icon = PACE_ICON[p]
            return (
              <button
                key={p}
                type="button"
                {...pace(p)}
                className={cx(
                  'flex flex-col items-center gap-1.5 rounded-card px-2 py-3 transition-colors duration-200 ease-out',
                  on ? 'border-2 border-accent bg-accent/12 py-[11px]' : 'border border-border bg-surface hover:border-border-strong',
                )}
              >
                <Icon size={22} className={on ? 'text-accent' : 'text-muted'} aria-hidden="true" />
                <span className="text-[15px] font-semibold">{PACE_LABEL[p]}</span>
                <span className={cx('text-xs', on ? 'text-accent' : 'text-muted')}>{PACE_HINT[p]}</span>
              </button>
            )
          })}
        </div>
      </section>

      <section className="flex flex-col gap-2" role="group" aria-label={T.TripWizard.k26}>
        <h2 className={heading}>
          {T.TripWizard.k25} <span className="font-normal">{T.TripWizard.k24}</span>
        </h2>
        <div className="flex flex-wrap gap-2">
          {INTERESTS.map((i) => (
            <Chip key={i} on={brief.interests.includes(i)} onClick={() => patch({ interests: toggleIn(brief.interests, i) })}>
              {tv(i)}
            </Chip>
          ))}
        </div>
      </section>

      <section className="rounded-[20px] border border-border bg-surface px-3.5 py-0.5">
        <SwitchRow on={brief.kosher} onChange={(kosher) => patch({ kosher })} title={T.TripWizard.k23} hint={T.TripWizard.k22} divider />
        <SwitchRow on={brief.shortWalks ?? true} onChange={(shortWalks) => patch({ shortWalks })} title={T.TripWizard.k21} hint={T.TripWizard.k20} />
      </section>

      <section className="flex flex-col gap-2">
        <h2 className={heading}>{T.TripWizard.k19}</h2>
        <div role="radiogroup" aria-label={T.TripWizard.k18} className="flex flex-wrap gap-2">
          {LOCAL_TRANSPORT.map((t) => {
            const on = transport === t
            return (
              <button
                key={t}
                type="button"
                {...transportRadio(t)}
                className={cx(
                  'h-10 rounded-full border px-3.5 text-[14px] transition-colors duration-200 ease-out',
                  on ? 'border-accent bg-accent/12 font-semibold text-accent' : 'border-border-strong bg-surface font-medium hover:border-accent',
                )}
              >
                {tv(t)}
              </button>
            )
          })}
        </div>
      </section>
    </>
  )
}

/** A row with a title, a hint and an on/off switch */
function SwitchRow({ on, onChange, title, hint, divider }: { on: boolean; onChange: (v: boolean) => void; title: string; hint: string; divider?: boolean }) {
  return (
    <div className={cx('flex items-center justify-between gap-3 py-2.5', divider && 'border-b border-border')}>
      <div className="flex flex-col gap-0.5">
        <span className="text-[15px] font-medium">{title}</span>
        <span className="text-xs text-muted">{hint}</span>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-label={title}
        onClick={() => onChange(!on)}
        className={cx('relative h-8 w-[52px] shrink-0 rounded-full transition-colors duration-200 ease-out', on ? 'bg-accent' : 'bg-border-strong')}
      >
        <span className={cx('absolute top-[3px] size-[26px] rounded-full bg-white shadow-[0_1px_3px_rgba(0,0,0,0.2)] transition-all duration-200 ease-out', on ? 'end-[3px]' : 'start-[3px]')} />
      </button>
    </div>
  )
}

/* ---------- 4. how much ---------- */

/** Approximate shekels per euro, for the ₪ / € switch (estimates only) */
const ILS_PER_EUR = 4
const BAR_COLORS = ['bg-accent', 'bg-[#5FC2AE]', 'bg-[#D8C7A6]', 'bg-[#9AA1AB]']
const TIER_DESC = { budget: T.TripWizard.k17, comfort: T.TripWizard.k16, premium: T.TripWizard.k15 } as const

function BudgetStep({ brief, patch }: StepProps) {
  const [eur, setEur] = useState(false)
  const people = travelers(brief)
  const chosen = brief.tier === 'custom' ? 'comfort' : brief.tier
  const TIERS = ['budget', 'comfort', 'premium'] as const
  const tier = radioKeys(TIERS, chosen, (t) => patch({ tier: t }))
  const fmt = (ils: number) => (eur ? `€${(Math.round(ils / ILS_PER_EUR / 10) * 10).toLocaleString('en-US')}` : money(ils))

  return (
    <>
      <div className="flex items-end justify-between gap-3">
        <div className="flex flex-col gap-1.5">
          <h1 className="text-[28px] leading-tight font-bold">{T.TripWizard.k14}</h1>
          <p className="text-[15px] leading-[1.45] text-muted">
            {T.TripWizard.k13}{people} {T.TripWizard.k12} {brief.flightPerPerson ? T.TripWizard.k11 : T.TripWizard.k8}.
          </p>
        </div>
        <div role="group" aria-label={T.TripWizard.k10} className="flex shrink-0 rounded-xl bg-raised p-[3px]">
          {[
            { on: !eur, label: '₪', set: false },
            { on: eur, label: '€', set: true },
          ].map((c) => (
            <button
              key={c.label}
              type="button"
              aria-pressed={c.on}
              onClick={() => setEur(c.set)}
              className={cx('h-9 w-11 rounded-[9px] text-[15px]', c.on ? 'bg-surface font-semibold shadow-[0_1px_3px_rgba(21,24,29,0.1)]' : 'font-medium text-muted')}
            >
              {c.label}
            </button>
          ))}
        </div>
      </div>

      <div role="radiogroup" aria-label={T.TripWizard.k9} className="flex flex-col gap-2">
        {TIERS.map((t) => {
          const e = estimate(brief, t)
          const on = chosen === t
          const parts = [
            { label: T.TripWizard.k8, value: e.lodging },
            { label: T.TripWizard.k7, value: e.flights },
            { label: T.TripWizard.k6, value: e.food },
            { label: T.TripWizard.k5, value: e.attractions + e.intercity },
          ].filter((p) => p.value > 0)
          return (
            <button
              key={t}
              type="button"
              {...tier(t)}
              className={cx(
                'flex flex-col gap-3 rounded-card bg-surface text-start transition-colors duration-200 ease-out',
                on ? 'border-2 border-accent p-[13px] shadow-[0_6px_18px_rgba(11,127,109,0.12)]' : 'border border-border p-3.5 hover:border-border-strong',
              )}
            >
              <span className="flex w-full items-center gap-3">
                <span className={cx('flex size-[22px] shrink-0 items-center justify-center rounded-full border-2', on ? 'border-accent' : 'border-border-strong')} aria-hidden="true">
                  {on && <span className="size-2.5 rounded-full bg-accent" />}
                </span>
                <span className="flex flex-1 flex-col gap-0.5">
                  <span className="text-base font-semibold">{TIER_LABEL[t]}</span>
                  <span className="text-[13px] text-muted">{TIER_DESC[t]}</span>
                </span>
                <span className={cx('text-[17px] font-bold', on && 'text-accent')}>{fmt(e.total)}</span>
              </span>
              {on && (
                <>
                  <span aria-hidden="true" className="flex h-2.5 w-full gap-0.5 overflow-hidden rounded-full">
                    {parts.map((p, i) => (
                      <span key={p.label} className={BAR_COLORS[i]} style={{ width: `${(p.value / e.total) * 100}%` }} />
                    ))}
                  </span>
                  <span className="grid w-full grid-cols-2 gap-x-3 gap-y-1.5 text-[13px]">
                    {parts.map((p, i) => (
                      <span key={p.label} className="flex items-center gap-1.5">
                        <span className={cx('size-2.5 shrink-0 rounded-[3px]', BAR_COLORS[i])} />
                        {p.label}
                        <strong className="ms-auto font-semibold">{fmt(p.value)}</strong>
                      </span>
                    ))}
                  </span>
                  {!e.flights && <span className="text-xs text-muted">{T.TripWizard.k4}</span>}
                </>
              )}
            </button>
          )
        })}
      </div>

      <p className="flex items-start gap-2 text-[13px] leading-[1.45] text-muted">
        <Info size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
        {T.TripWizard.k3}{eur ? T.TripWizard.k2 : ''}{T.TripWizard.k1}
      </p>
    </>
  )
}
