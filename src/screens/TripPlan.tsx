import { useState } from 'react'
import { ArrowRight, CalendarDays, Pencil, Route } from 'lucide-react'
import { IconButton } from '../components/ui'
import {
  ActivitySection,
  DateRangeFields,
  LegsSection,
  LodgingSection,
  RestaurantSection,
  Section,
  validRange,
  type DayOption,
} from '../components/PlanSections'
import { isoRange, shortDate, tripLegs } from '../data/helpers'
import { useTrip } from '../state/TripStore'
import { navigate } from '../router'
import { T } from '../i18n'

/** Trip details: dates, lodging, restaurants and activities, editable any time. */
export default function TripPlan() {
  const { state, dispatch } = useTrip()
  const { trip } = state
  const first = trip.days[0]?.date ?? ''
  const last = trip.days[trip.days.length - 1]?.date ?? ''
  const [start, setStart] = useState(first)
  const [end, setEnd] = useState(last)

  const legs = tripLegs(trip)
  const city = legs.map((l) => l.destination.name).join(' ') || (trip.destination?.name ?? '')
  const days = trip.days.map((d, i) => ({ id: d.id, date: d.date, label: T.TripPlan.k9(i + 1, shortDate(d.date)) }))
  const legViews = legs.map((l) => {
    const from = trip.days.indexOf(l.days[0]) + 1
    return {
      destination: l.destination,
      from,
      to: from + l.days.length - 1,
      fromDate: l.days[0].date,
      toDate: l.days[l.days.length - 1].date,
      dayIds: l.days.map((d) => d.id),
      stops: l.days.reduce((n, d) => n + d.stops.length, 0),
    }
  })
  const countries = [...new Set(legs.map((l) => l.destination.country).filter(Boolean))]

  const changed = start !== first || end !== last
  const keep = new Set(validRange(start, end) ? isoRange(start, end) : [])
  const lostStops = changed ? trip.days.filter((d) => !keep.has(d.date)).reduce((n, d) => n + d.stops.length, 0) : 0

  return (
    <div className="mx-auto flex min-h-full max-w-[560px] flex-col gap-4 px-4 pt-4 pb-10">
      <header className="flex items-center gap-3">
        <IconButton label={T.TripPlan.k8} onClick={() => (history.length > 1 ? history.back() : navigate('/overview'))}>
          <ArrowRight size={20} aria-hidden="true" />
        </IconButton>
        <div className="flex min-w-0 flex-col">
          <h1 className="truncate text-2xl font-bold">{T.TripPlan.k7}</h1>
          <span className="text-[13px] text-muted">
            {trip.name}
            {countries.length ? ` · ${countries.join(', ')}` : ''}
          </span>
        </div>
        <div className="ms-auto flex gap-2">
          <IconButton label={T.TripPlan.k6} to="/build">
            <Route size={20} aria-hidden="true" />
          </IconButton>
          <IconButton label={T.TripPlan.k5} to="/edit">
            <Pencil size={20} aria-hidden="true" />
          </IconButton>
        </div>
      </header>

      <Section icon={CalendarDays} title={T.TripPlan.k4}>
        <DateRangeFields
          start={start}
          end={end}
          onChange={(s, e) => {
            setStart(s)
            setEnd(e)
          }}
          note={
            changed && (
              <div className="flex flex-col gap-2">
                {lostStops > 0 && (
                  <p role="alert" className="rounded-card border border-dashed border-accent-2 bg-accent-2/6 px-3 py-2 text-[13px] text-accent-2">
                    {lostStops} {T.TripPlan.k3}
                  </p>
                )}
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={!validRange(start, end)}
                    onClick={() => dispatch({ type: 'setTripDates', startDate: start, endDate: end })}
                    className="h-11 rounded-tile bg-accent text-[15px] font-semibold text-on-accent disabled:opacity-40"
                  >
                    {T.TripPlan.k2}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setStart(first)
                      setEnd(last)
                    }}
                    className="h-11 rounded-tile border border-border-strong text-[15px] font-medium"
                  >
                    {T.TripPlan.k1}
                  </button>
                </div>
              </div>
            )
          }
        />
      </Section>

      <LegsSection legs={legViews} days={days} onSet={(dayIds, destination) => dispatch({ type: 'setDaysDestination', dayIds, destination })} />

      <LodgingSection
        items={trip.lodgings ?? []}
        onAdd={(item) => dispatch({ type: 'addLodging', item })}
        onRemove={(id) => dispatch({ type: 'removeExtra', list: 'lodgings', id })}
        city={city}
        defaultIn={first}
        defaultOut={last}
      />
      <RestaurantSection
        items={trip.restaurants ?? []}
        onAdd={(item) => dispatch({ type: 'addRestaurant', item })}
        onRemove={(id) => dispatch({ type: 'removeExtra', list: 'restaurants', id })}
        city={city}
        days={days as DayOption[]}
      />
      <ActivitySection
        items={trip.activities ?? []}
        onAdd={(item) => dispatch({ type: 'addActivity', item })}
        onRemove={(id) => dispatch({ type: 'removeExtra', list: 'activities', id })}
        city={city}
        days={days as DayOption[]}
      />
    </div>
  )
}
