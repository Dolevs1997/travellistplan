import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { ArrowLeft, Bell, MapPin, Pencil, Plus, Search, Trash2 } from 'lucide-react'
import { BottomNav, Fab, IconButton, ScreenHeader, Tag, cx } from '../components/ui'
import { countdownLabel, daysUntil, isoInDays, tripRange, tripStats } from '../data/helpers'
import type { Destination, Trip } from '../data/types'
import { isSampleTrip, useTrip } from '../state/TripStore'
import { startWizard } from './TripWizard'
import { destinationSub, useDestinationSearch } from '../data/useDestinationSearch'
import { useCityPhoto } from '../data/cityPhoto'
import { idea, inSeason, seasonLabel, upcomingIdeas, type Idea } from '../data/seasonal'
import { href, navigate } from '../router'
import { T } from '../i18n'

const greeting = () => {
  const h = new Date().getHours()
  if (h < 12) return T.Home.k45
  if (h < 17) return T.Home.k44
  if (h < 21) return T.Home.k43
  return T.Home.k42
}

const planned = (t: Trip) => !!t.destination && t.days.length > 0

/** The user's next trip: the soonest upcoming one with a destination, else the latest past one */
function nextTrip(trips: Trip[]) {
  const today = isoInDays(0)
  const withDest = trips.filter(planned)
  const upcoming = withDest.filter((t) => t.days[t.days.length - 1].date >= today).sort((a, b) => a.days[0].date.localeCompare(b.days[0].date))
  return upcoming[0] ?? withDest[withDest.length - 1] ?? null
}

/** The trip's destinations in order, with which days are spent in each */
function tripLegs(trip: Trip) {
  const legs: { dest: Destination; from: number; to: number }[] = []
  trip.days.forEach((day, i) => {
    const dest = day.destination ?? trip.destination
    if (!dest) return
    const last = legs[legs.length - 1]
    if (last && last.dest.id === dest.id) last.to = i + 1
    else legs.push({ dest, from: i + 1, to: i + 1 })
  })
  return legs
}

const dayRange = (from: number, to: number) => (from === to ? T.Home.k41(from) : T.Home.k40(from, to))

export default function Home() {
  const { state, dispatch } = useTrip()
  // Only the user's own trips: the bundled sample never shows here
  const own = state.trips.filter((t) => !isSampleTrip(t))
  const trip = nextTrip(own)
  const others = own.filter((t) => t.id !== trip?.id)

  // A trip opens on its overview (days, lodging, restaurants, transport); the map is one tap from there
  const openTrip = (id: string) => {
    dispatch({ type: 'setActiveTrip', tripId: id })
    navigate('/overview')
  }
  const newTrip = () => startWizard()
  const editTrip = (id: string) => {
    dispatch({ type: 'setActiveTrip', tripId: id })
    navigate('/edit')
  }
  const [deleting, setDeleting] = useState<Trip | null>(null)
  const removeTrip = (t: Trip) => {
    dispatch({ type: 'deleteTrip', tripId: t.id })
    setDeleting(null)
    flash(T.Home.k39(t.name))
  }

  const [notice, setNotice] = useState('')
  // One toast at a time: a new message restarts the timer instead of being cleared by the last one's
  const noticeTimer = useRef<number | undefined>(undefined)
  const flash = (msg: string) => {
    window.clearTimeout(noticeTimer.current)
    setNotice(msg)
    noticeTimer.current = window.setTimeout(() => setNotice(''), 2200)
  }
  useEffect(() => () => window.clearTimeout(noticeTimer.current), [])

  return (
    <div className="mx-auto min-h-full max-w-[560px] px-5 pt-5 pb-[180px]">
      <div className="flex flex-col gap-[18px]">
        <ScreenHeader
          eyebrow={greeting()}
          title={T.Home.k38}
          action={
            <IconButton label={T.Home.k37} onClick={() => flash(T.Home.k36)}>
              <Bell size={20} aria-hidden="true" />
            </IconButton>
          }
        />

        <DestinationSearch />

        {trip ? (
          <>
            <NextTripCard trip={trip} onOpen={() => openTrip(trip.id)} onEdit={() => editTrip(trip.id)} onDelete={() => setDeleting(trip)} />
            <TripDestinations
              trip={trip}
              onOpen={(i) => {
                dispatch({ type: 'setActiveTrip', tripId: trip.id })
                navigate(`/city/${i}`)
              }}
            />
          </>
        ) : (
          <EmptyCard onNew={newTrip} />
        )}

        <SeasonalIdeas />

        {others.length > 0 && (
          <section className="flex flex-col gap-3" aria-labelledby="other-trips">
            <h2 id="other-trips" className="text-lg font-semibold">
              {trip ? T.Home.k35 : T.Home.k34}
            </h2>
            <ul className="flex flex-col gap-2">
              {others.map((t) => (
                <li key={t.id}>
                  <OtherTripRow trip={t} onOpen={() => openTrip(t.id)} onEdit={() => editTrip(t.id)} onDelete={() => setDeleting(t)} />
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>

      <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-[176px] z-40 flex justify-center px-6">
        {notice && <span className="rounded-full border border-border bg-raised px-4 py-2 text-center text-sm">{notice}</span>}
      </div>

      {deleting && <ConfirmDelete trip={deleting} onConfirm={() => removeTrip(deleting)} onCancel={() => setDeleting(null)} />}

      <Fab label={T.Home.k33} onClick={newTrip}>
        <Plus size={26} strokeWidth={2.25} aria-hidden="true" />
      </Fab>
      <BottomNav active="home" />
    </div>
  )
}

/**
 * Search field: matching destinations appear under it; picking one starts the new-trip wizard there.
 * A combobox (WAI-ARIA APG): focus stays in the field, the arrow keys move through the suggestions,
 * Enter picks the highlighted one (or the first), Escape closes the list.
 */
function DestinationSearch() {
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const listId = useId()
  const query = q.trim()
  const { matches, loading, noMatch, hebrewMiss } = useDestinationSearch(query)
  const pick = (d: Destination) => startWizard(d)
  const shown = open && matches.length > 0
  // The highlighted suggestion, if it's still in the list
  const current = shown && active < matches.length ? active : -1
  const optionId = (i: number) => `${listId}-${i}`

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      if (!matches.length) return
      setOpen(true)
      const step = e.key === 'ArrowDown' ? 1 : -1
      setActive((current + step + matches.length) % matches.length)
    } else if (e.key === 'Escape' && shown) {
      e.preventDefault()
      setOpen(false)
      setActive(-1)
    }
  }

  return (
      <form
        role="search"
        onSubmit={(e) => {
          e.preventDefault()
          const d = matches[current] ?? matches[0]
          if (d) pick(d)
          else startWizard()
        }}
        className="relative"
      >
        <label className="flex h-[52px] items-center gap-2.5 rounded-2xl border border-border bg-surface px-4 text-muted focus-within:border-accent">
          <Search size={20} aria-hidden="true" />
          <span className="sr-only">{T.Home.k32}</span>
          <input
            type="search"
            value={q}
            onChange={(e) => {
              setQ(e.target.value)
              setOpen(true)
              setActive(-1)
            }}
            onFocus={() => setOpen(true)}
            onBlur={() => setOpen(false)}
            onKeyDown={onKeyDown}
            placeholder={T.Home.k31}
            role="combobox"
            aria-expanded={shown}
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={current >= 0 ? optionId(current) : undefined}
            className="min-w-0 flex-1 bg-transparent text-[15px] text-text outline-none placeholder:text-muted"
          />
        </label>
        {open && matches.length === 0 && (loading || noMatch) && (
          <p role="status" className="absolute inset-x-0 top-[calc(100%+6px)] z-30 rounded-card border border-border bg-surface px-4 py-3 text-[13px] text-muted shadow-[var(--float-shadow)]">
            {loading ? T.Home.k30 : hebrewMiss ? T.Home.k29 : T.Home.k28(query)}
          </p>
        )}
        {shown && (
          <ul
            id={listId}
            role="listbox"
            aria-label={T.Home.k27}
            className="absolute inset-x-0 top-[calc(100%+6px)] z-30 overflow-hidden rounded-card border border-border bg-surface shadow-[var(--float-shadow)]"
          >
            {matches.map((d, i) => (
              <li
                key={d.id}
                id={optionId(i)}
                role="option"
                aria-selected={i === current}
                // Keeps focus in the field, so the list doesn't close before the click lands
                onMouseDown={(e) => e.preventDefault()}
                onMouseEnter={() => setActive(i)}
                onClick={() => pick(d)}
                className={cx('flex cursor-pointer items-center gap-3 px-4 py-3 text-start', i === current && 'bg-raised')}
              >
                <MapPin size={18} className="shrink-0 text-accent" aria-hidden="true" />
                <span className="flex flex-col">
                  <span className="text-[15px] font-medium">{d.name}</span>
                  <span className="text-[12px] text-muted">{destinationSub(d)}</span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </form>
  )
}

/** The next trip, with a photo of its first destination (the map shows while the photo loads or if none exists) */
function NextTripCard({ trip, onOpen, onEdit, onDelete }: { trip: Trip; onOpen: () => void; onEdit: () => void; onDelete: () => void }) {
  const stats = tripStats(trip)
  const photo = useCityPhoto(trip.destination)
  const [failed, setFailed] = useState(false)
  const showPhoto = photo && !failed

  return (
    <article className="overflow-hidden rounded-phone border border-border bg-surface shadow-[0_8px_24px_rgba(21,24,29,0.06)]">
      <div className="relative h-[196px] bg-map-bg">
        {showPhoto ? (
          <img src={photo.src} alt={T.Home.k47(trip.destination?.name ?? T.Home.k26)} onError={() => setFailed(true)} className="size-full object-cover" />
        ) : (
          <span className="flex size-full items-center justify-center bg-water text-accent" aria-hidden="true">
            <MapPin size={36} />
          </span>
        )}
        <span className="absolute top-3 start-3 flex h-[30px] items-center gap-1.5 rounded-full bg-surface px-3 text-xs font-semibold shadow-sm">
          <span className="size-1.5 rounded-full bg-accent" />
          {countdownLabel(daysUntil(trip.days[0].date))}
        </span>
      </div>
      <div className="flex flex-col gap-3.5 p-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 flex-col gap-1">
            <span className="text-[11px] font-semibold text-accent">{T.Home.k25}</span>
            <h2 className="truncate text-lg font-semibold">{trip.name}</h2>
            <span className="text-[13px] text-muted">
              {tripRange(trip)} · {trip.days.length} {T.Home.k24}
            </span>
          </div>
          <button
            type="button"
            onClick={onOpen}
            aria-label={T.Home.k23(trip.name)}
            className="flex size-11 shrink-0 items-center justify-center rounded-tile bg-accent text-on-accent transition-transform duration-200 ease-out hover:scale-105"
          >
            <ArrowLeft size={20} aria-hidden="true" />
          </button>
        </div>
        <dl className="grid grid-cols-3 gap-2">
          <Stat value={stats.stops} label={T.Home.k22} />
          <Stat value={stats.cities} label={T.Home.k21} />
          <Stat value={stats.unplanned} label={T.Home.k20} orange />
        </dl>
        <TripActions name={trip.name} onEdit={onEdit} onDelete={onDelete} />
      </div>
    </article>
  )
}

/** Photo strip of the destinations in the next trip */
function TripDestinations({ trip, onOpen }: { trip: Trip; onOpen: (legIndex: number) => void }) {
  const legs = tripLegs(trip)
  if (legs.length === 0) return null
  return (
    <section className="flex flex-col gap-3" aria-labelledby="trip-dests">
      <div className="flex items-center justify-between">
        <h2 id="trip-dests" className="text-lg font-semibold">
          {T.Home.k19}
        </h2>
        <a href={href('/trip/schedule')} className="flex min-h-11 items-center text-[13px] font-medium text-accent">
          {T.Home.k18}
        </a>
      </div>
      <ul className="no-scrollbar -mx-5 flex gap-2.5 overflow-x-auto px-5">
        {legs.map((leg, i) => (
          <li key={`${leg.dest.id}-${leg.from}`} className="shrink-0">
            <DestinationTile dest={leg.dest} days={dayRange(leg.from, leg.to)} onOpen={() => onOpen(i)} />
          </li>
        ))}
      </ul>
    </section>
  )
}

function DestinationTile({ dest, days, onOpen }: { dest: Destination; days: string; onOpen: () => void }) {
  const photo = useCityPhoto(dest)
  const [failed, setFailed] = useState(false)
  return (
    <button type="button" onClick={onOpen} className="flex w-[136px] flex-col gap-2 text-start">
      {photo && !failed ? (
        <img src={photo.src} alt="" onError={() => setFailed(true)} className="h-[116px] w-full rounded-card object-cover" />
      ) : (
        <span className="flex h-[116px] w-full items-center justify-center rounded-card bg-water text-accent" aria-hidden="true">
          <MapPin size={26} />
        </span>
      )}
      <span className="flex flex-col gap-0.5 px-0.5">
        <span className="text-[15px] font-semibold">{dest.name}</span>
        <span className="text-xs text-muted">{days}</span>
      </span>
    </button>
  )
}

function OtherTripRow({ trip: t, onOpen, onEdit, onDelete }: { trip: Trip; onOpen: () => void; onEdit: () => void; onDelete: () => void }) {
  const photo = useCityPhoto(t.destination)
  const [failed, setFailed] = useState(false)
  const icon = 'flex size-11 shrink-0 items-center justify-center rounded-tile text-muted transition-colors duration-200 ease-out'
  return (
    <div className="flex items-center gap-1 rounded-card border border-border bg-surface p-2.5 pe-1.5 transition-colors duration-200 ease-out hover:border-border-strong">
      <button type="button" onClick={onOpen} className="flex min-w-0 flex-1 items-center gap-3 text-start">
        {photo && !failed ? (
          <img src={photo.src} alt="" onError={() => setFailed(true)} className="size-11 shrink-0 rounded-tile object-cover" />
        ) : (
          <span
            className={cx(
              'flex size-11 shrink-0 items-center justify-center rounded-tile',
              t.destination ? 'bg-water text-accent' : 'border-[1.5px] border-dashed border-accent-2 text-accent-2',
            )}
          >
            <MapPin size={20} aria-hidden="true" />
          </span>
        )}
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="truncate text-base font-semibold">{t.name}</span>
          <span className={cx('truncate text-[13px]', t.destination ? 'text-muted' : 'text-accent-2')}>
            {planned(t) ? T.Home.k17(tripRange(t), t.days.length) : T.Home.k16}
          </span>
        </span>
        {!t.destination && <Tag tone="muted">{T.Home.k15}</Tag>}
      </button>
      {t.destination && (
        <button type="button" aria-label={T.Home.k14(t.name)} onClick={onEdit} className={cx(icon, 'hover:bg-raised hover:text-text')}>
          <Pencil size={18} aria-hidden="true" />
        </button>
      )}
      <button type="button" aria-label={T.Home.k12(t.name)} onClick={onDelete} className={cx(icon, 'hover:bg-[#B42318]/10 hover:text-[#B42318]')}>
        <Trash2 size={18} aria-hidden="true" />
      </button>
    </div>
  )
}

/** Edit and delete, under the next trip's details */
function TripActions({ name, onEdit, onDelete }: { name: string; onEdit: () => void; onDelete: () => void }) {
  return (
    <div className="grid grid-cols-2 gap-2">
      <button type="button" onClick={onEdit} aria-label={T.Home.k14(name)} className="flex h-11 items-center justify-center gap-2 rounded-tile border border-border-strong bg-surface text-[14px] font-medium">
        <Pencil size={16} className="text-accent" aria-hidden="true" />
        {T.Home.k13}
      </button>
      <button
        type="button"
        onClick={onDelete}
        aria-label={T.Home.k12(name)}
        className="flex h-11 items-center justify-center gap-2 rounded-tile border border-border-strong bg-surface text-[14px] font-medium text-[#B42318]"
      >
        <Trash2 size={16} aria-hidden="true" />
        {T.Home.k11}
      </button>
    </div>
  )
}

/**
 * "Delete this trip?" – deleting can't be undone. A native modal <dialog>: the browser keeps focus inside it,
 * makes the page behind it inert and closes it on Escape; on close, focus goes back to the button that opened it.
 */
function ConfirmDelete({ trip, onConfirm, onCancel }: { trip: Trip; onConfirm: () => void; onCancel: () => void }) {
  const titleId = useId()
  const dialogRef = useRef<HTMLDialogElement>(null)
  const cancelRef = useRef<HTMLButtonElement>(null)
  // Before paint, so it never shows as a non-modal box for a frame
  useLayoutEffect(() => {
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const dialog = dialogRef.current
    dialog?.showModal()
    cancelRef.current?.focus()
    return () => {
      dialog?.close() // while it's modal the page is inert, and focus can't move back to it
      opener?.focus()
    }
  }, [])
  const stops = trip.days.reduce((n, d) => n + d.stops.length, 0)
  return (
    <dialog
      ref={dialogRef}
      role="alertdialog"
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault() // the screen closes it, by no longer rendering it
        onCancel()
      }}
      className="m-0 size-full max-h-none max-w-none bg-transparent p-0 backdrop:bg-black/40"
    >
      <div className="flex size-full items-end justify-center p-4 sm:items-center" onClick={onCancel}>
        <div onClick={(e) => e.stopPropagation()} className="flex w-full max-w-[420px] flex-col gap-4 rounded-phone bg-surface p-5 text-text shadow-[var(--float-shadow)]">
          <div className="flex flex-col gap-1.5">
            <h2 id={titleId} className="text-lg font-bold">
              {T.Home.k10}{trip.name}{T.Home.k9}
            </h2>
            <p className="text-[14px] leading-relaxed text-muted">
              {trip.days.length ? T.Home.k48(trip.days.length, stops ? T.Home.k46(stops === 1 ? T.Home.k8 : T.Home.k7(stops)) : '') : ''}{T.Home.k6}
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button ref={cancelRef} type="button" onClick={onCancel} className="h-12 rounded-tile border border-border-strong bg-surface text-[15px] font-medium">
              {T.Home.k5}
            </button>
            <button type="button" onClick={onConfirm} className="h-12 rounded-tile bg-[#B42318] text-[15px] font-semibold text-white">
              {T.Home.k4}
            </button>
          </div>
        </div>
      </div>
    </dialog>
  )
}

/** No destination chosen yet: a big photo and an invitation to plan */
function EmptyCard({ onNew }: { onNew: () => void }) {
  const hero = idea('amalfi')
  const photo = useCityPhoto(hero?.dest)
  const [failed, setFailed] = useState(false)
  return (
    <article className="relative flex min-h-[300px] flex-col justify-end overflow-hidden rounded-phone bg-water text-white">
      {photo && !failed && <img src={photo.src} alt="" onError={() => setFailed(true)} className="absolute inset-0 size-full object-cover" />}
      <span className="absolute inset-0 bg-[linear-gradient(to_top,rgba(12,14,18,0.86)_0%,rgba(12,14,18,0.45)_45%,rgba(12,14,18,0.05)_75%)]" aria-hidden="true" />
      <div className="relative flex flex-col gap-3 p-5">
        <div className="flex flex-col gap-1">
          <h2 className="text-[28px] leading-tight font-extrabold">{T.Dest.k24}</h2>
          <p className="max-w-[300px] text-[14px] leading-relaxed text-white/90">{T.Dest.k25}</p>
        </div>
        <button type="button" onClick={onNew} className="flex h-12 items-center justify-center gap-2 self-start rounded-tile bg-accent px-5 text-[15px] font-semibold text-on-accent">
          <Plus size={18} aria-hidden="true" />
          {T.Home.k1}
        </button>
      </div>
    </article>
  )
}

/** "Where to fly in the coming months?": photo cards of cities in season soon; each opens the city's page */
function SeasonalIdeas() {
  const ideas = upcomingIdeas()
  return (
    <section className="flex flex-col gap-3" aria-labelledby="seasonal">
      <h2 id="seasonal" className="text-lg font-semibold">
        {T.Dest.k1}
      </h2>
      <ul className="no-scrollbar -mx-5 flex gap-2.5 overflow-x-auto px-5">
        {ideas.map((i) => (
          <li key={i.id} className="shrink-0">
            <IdeaCard idea={i} />
          </li>
        ))}
      </ul>
    </section>
  )
}

function IdeaCard({ idea: i }: { idea: Idea }) {
  const photo = useCityPhoto(i.dest)
  const [failed, setFailed] = useState(false)
  return (
    <a href={href(`/dest/${i.id}`)} aria-label={T.Dest.k26(i.dest.name, seasonLabel(i))} className="relative flex h-[214px] w-[164px] flex-col justify-end overflow-hidden rounded-card bg-water text-white">
      {photo && !failed ? (
        <img src={photo.src} alt="" loading="lazy" onError={() => setFailed(true)} className="absolute inset-0 size-full object-cover" />
      ) : (
        <span className="absolute inset-0 flex items-center justify-center text-accent" aria-hidden="true">
          <MapPin size={28} />
        </span>
      )}
      <span className="absolute inset-0 bg-[linear-gradient(to_top,rgba(12,14,18,0.86)_0%,rgba(12,14,18,0.5)_40%,rgba(12,14,18,0)_70%)]" aria-hidden="true" />
      {inSeason(i) && (
        <span className="absolute top-2.5 start-2.5 flex h-6 items-center rounded-full bg-white px-2.5 text-[11px] font-semibold text-[#15181D]">{T.Dest.k28}</span>
      )}
      <span className="relative flex flex-col gap-0.5 p-3">
        <span className="text-[17px] font-bold">{i.dest.name}</span>
        <span className="text-xs text-white/90">{seasonLabel(i)}</span>
      </span>
    </a>
  )
}

function Stat({ value, label, orange }: { value: number; label: string; orange?: boolean }) {
  return (
    <div className={cx('flex flex-col-reverse gap-0.5 rounded-tile px-3 py-2.5', orange ? 'border border-dashed border-accent-2/55 bg-accent-2/8' : 'bg-raised')}>
      <dt className={cx('text-xs', orange ? 'text-accent-2' : 'text-muted')}>{label}</dt>
      <dd className={cx('text-lg font-semibold', orange && 'text-accent-2')}>{value}</dd>
    </div>
  )
}
