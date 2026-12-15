import { useState } from 'react'
import { ArrowRight } from 'lucide-react'
import { FlightCard } from '../components/FlightsStep'
import PasteFlights, { flightsFrom } from '../components/PasteFlights'
import { IconButton } from '../components/ui'
import { autoBuild } from '../data/autoBuild'
import { DEFAULT_FLIGHTS } from '../data/flightPlan'
import { durationLabel, toMin } from '../data/helpers'
import type { TripFlights } from '../data/types'
import { navigate } from '../router'
import { useTrip } from '../state/TripStore'
import { T } from '../i18n'

/**
 * Flight times after the trip was built: paste the airline's confirmation (or type the times), then
 * rebuild only the first and last day around them. The other days keep their places.
 */
export default function EditFlights() {
  const { state, dispatch } = useTrip()
  const { trip } = state
  const brief = trip.brief
  const old = brief?.flights ?? DEFAULT_FLIGHTS
  const [f, setF] = useState<TripFlights>(old)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(false)
  const back = () => (history.length > 1 ? history.back() : navigate('/days'))

  const first = brief?.legs[0]?.destination
  const last = brief?.legs[brief.legs.length - 1]?.destination
  if (!brief || !first || !last || !trip.days.length) {
    return (
      <div className="mx-auto flex max-w-[560px] flex-col items-center gap-4 px-5 pt-16 text-center">
        <p className="text-muted">{T.EditFlights.k20}</p>
        <button type="button" onClick={back} className="h-11 rounded-tile bg-accent px-5 font-semibold text-on-accent">
          {T.EditFlights.k2}
        </button>
      </div>
    )
  }

  const timesChanged = f.arrive !== old.arrive || f.depart !== old.depart
  const rebuild = !!brief.autoBuilt && timesChanged
  const shift = (a: string, b: string, earlier: (d: string) => string, later: (d: string) => string) => {
    const d = toMin(b) - toMin(a)
    return d === 0 ? '' : d < 0 ? earlier(durationLabel(-d)) : later(durationLabel(d))
  }
  const impact = [shift(old.arrive, f.arrive, T.EditFlights.k10, T.EditFlights.k11), shift(old.depart, f.depart, T.EditFlights.k12, T.EditFlights.k13), T.EditFlights.k14(f.arrive, f.depart)]
    .filter(Boolean)
    .join(' ')

  const save = async (andDays: boolean) => {
    const next = { ...brief, flights: { ...f, known: true } }
    dispatch({ type: 'setBrief', brief: next })
    if (!andDays) return back()
    setBusy(true)
    setError(false)
    const ids = [...new Set([trip.days[0].id, trip.days[trip.days.length - 1].id])]
    try {
      const r = await autoBuild({ ...trip, brief: next }, () => {}, ids)
      if (!r.found) throw new Error('no places')
      for (const id of ids) {
        const d = r.days.find((x) => x.dayId === id)
        const day = trip.days.find((x) => x.id === id)!
        if (!d) {
          // No time for places that day now (a late landing): only a few-hours visit stays
          dispatch({ type: 'setDayStops', dayId: id, stops: day.stops.filter((s) => s.visitId) })
          continue
        }
        if (d.start || d.end) dispatch({ type: 'setDayHours', dayId: id, start: d.start ?? day.startTime ?? '10:00', end: d.end ?? day.endTime ?? '18:00' })
        dispatch({ type: 'setDayStops', dayId: id, stops: d.stops })
      }
      navigate('/days')
    } catch {
      setError(true)
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto flex min-h-full max-w-[560px] flex-col pb-[150px]">
      <div className="flex flex-col gap-3 px-5 pt-4">
        <header className="flex items-center gap-3">
          <IconButton label={T.EditFlights.k2} onClick={back}>
            <ArrowRight size={20} aria-hidden="true" />
          </IconButton>
          <div className="flex min-w-0 flex-col gap-0.5">
            <h1 className="text-[22px] font-bold">{T.EditFlights.k1}</h1>
            <span className="truncate text-[13px] text-muted">{trip.name}</span>
          </div>
        </header>

        <PasteFlights first={first} last={last} onParsed={(p) => setF((x) => flightsFrom(p, x))} />

        <FlightCard
          title={T.FlightsStep.k26}
          from={T.FlightsStep.k22}
          to={first.name}
          date={trip.days[0].date}
          label={T.FlightsStep.k25}
          time={f.arrive}
          number={f.arriveNo}
          place={first}
          toward={T.FlightsStep.k24}
          onTime={(v) => setF((x) => ({ ...x, arrive: v, known: true }))}
          onNumber={(v) => setF((x) => ({ ...x, arriveNo: v || undefined }))}
        />
        <FlightCard
          title={T.FlightsStep.k23}
          from={last.name}
          to={T.FlightsStep.k22}
          date={trip.days[trip.days.length - 1].date}
          label={T.FlightsStep.k21}
          time={f.depart}
          number={f.departNo}
          place={last}
          toward={T.FlightsStep.k20}
          onTime={(v) => setF((x) => ({ ...x, depart: v, known: true }))}
          onNumber={(v) => setF((x) => ({ ...x, departNo: v || undefined }))}
        />

        {rebuild ? (
          <p className="rounded-[14px] bg-raised px-3 py-2.5 text-[13px] leading-relaxed">{impact}</p>
        ) : (
          <p className="text-xs leading-relaxed text-muted">{T.EditFlights.k21}</p>
        )}
        {error && (
          <p role="alert" className="rounded-[14px] bg-accent-2/12 px-3 py-2.5 text-[13px] leading-relaxed text-accent-2">
            {T.EditFlights.k19}
          </p>
        )}
      </div>

      <div className="fixed inset-x-0 bottom-0 z-20 mx-auto flex max-w-[560px] flex-col gap-1 border-t border-border bg-surface px-5 pt-3 pb-[max(16px,env(safe-area-inset-bottom))]">
        <button type="button" disabled={busy} onClick={() => save(rebuild)} className="h-[52px] w-full rounded-2xl bg-accent text-base font-semibold text-on-accent disabled:opacity-60">
          {busy ? T.EditFlights.k18 : rebuild ? T.EditFlights.k15 : T.EditFlights.k17}
        </button>
        {rebuild && !busy && (
          <button type="button" onClick={() => save(false)} className="min-h-10 text-sm font-semibold text-accent">
            {T.EditFlights.k16}
          </button>
        )}
      </div>
    </div>
  )
}
