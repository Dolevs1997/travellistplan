import { useEffect, useState } from 'react'
import { Check, Sparkles } from 'lucide-react'
import { cx } from '../components/ui'
import { autoBuild } from '../data/autoBuild'
import { clockOf, flightPlan } from '../data/flightPlan'
import { tripLegs } from '../data/helpers'
import { PACE_LABEL } from '../data/brief'
import { navigate } from '../router'
import { useTrip } from '../state/TripStore'

/** Trips being built right now (the screen may mount twice, or be left and opened again) */
const running = new Set<string>()

/** "Build me the trip": shows what's being worked out, fills the days, then opens the trip */
export default function AutoBuild() {
  const { state, dispatch } = useTrip()
  const { trip } = state
  const brief = trip.brief
  const legs = tripLegs(trip)
  const [legsDone, setLegsDone] = useState(0)
  const [phase, setPhase] = useState<'places' | 'done' | 'failed'>(brief?.autoBuilt ? 'done' : 'places')

  useEffect(() => {
    if (!brief || brief.autoBuilt) {
      navigate('/trip')
      return
    }
    if (running.has(trip.id)) return
    running.add(trip.id)
    autoBuild(trip, (done) => setLegsDone(done))
      .then((r) => {
        dispatch({ type: 'setBrief', brief: { ...brief, stays: r.stays, autoBuilt: true } })
        for (const d of r.days) {
          const day = trip.days.find((x) => x.id === d.dayId)
          if (d.start || d.end) dispatch({ type: 'setDayHours', dayId: d.dayId, start: d.start ?? day?.startTime ?? '10:00', end: d.end ?? day?.endTime ?? '18:00' })
          dispatch({ type: 'setDayStops', dayId: d.dayId, stops: d.stops })
        }
        setPhase(r.found ? 'done' : 'failed')
        if (r.found) window.setTimeout(() => navigate('/days'), 900)
      })
      .catch(() => {
        dispatch({ type: 'setBrief', brief: { ...brief, autoBuilt: true } })
        setPhase('failed')
      })
      .finally(() => running.delete(trip.id))
    // Runs once for the trip just created
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  if (!brief) return null
  const plan = flightPlan(trip)
  const lastDay = trip.days.length
  const placesDone = phase !== 'places'
  const stayText = legs
    .map((l, i) => {
      const booked = trip.lodgings?.find((x) => x.checkIn === l.days[0].date)
      const area = trip.brief?.stays?.[i]
      return booked ? booked.name : area ? `${l.destination.name}: ${area.label}` : null
    })
    .filter(Boolean)
    .join(' · ')

  const steps: { title: string; sub: string; done: boolean; active?: boolean }[] = [
    {
      title: 'תיאום לטיסות',
      sub: [plan.arrive?.startAt != null ? `יום 1 מתחיל ב-${clockOf(plan.arrive.startAt)}` : 'יום 1: נחיתה ולינה', plan.depart ? `יום ${lastDay} נגמר ב-${clockOf(plan.depart.after[0].time)}` : ''].filter(Boolean).join(', '),
      done: true,
    },
    { title: 'לינה', sub: stayText || (placesDone ? 'במרכז העיר' : 'בוחרים אזור קרוב למקומות הכי מומלצים'), done: placesDone },
    ...(legs.length > 1
      ? [{ title: legs.length === 2 ? `מעבר מ${legs[0].destination.name} ל${legs[1].destination.name}` : `מעברים בין ${legs.length} ערים`, sub: 'בבוקר, והמקומות של אותו יום מתחילים אחר הצהריים', done: true }]
      : []),
    { title: 'מקומות לכל יום', sub: placesDone ? `לפי קצב ${PACE_LABEL[brief.pace]}` : `עיר ${Math.min(legsDone + 1, legs.length)} מתוך ${legs.length} · לפי הקצב ותחומי העניין`, done: placesDone, active: !placesDone },
    { title: 'מסעדות לארוחות', sub: 'ליד המקומות של כל יום', done: placesDone },
  ]

  return (
    <div className="mx-auto flex min-h-full max-w-[560px] flex-col gap-4 px-5 pt-14 pb-10">
      <span className="flex size-16 items-center justify-center self-center rounded-[20px] bg-accent/12 text-accent" aria-hidden="true">
        <Sparkles size={30} />
      </span>
      <div className="flex flex-col gap-1 text-center">
        <h1 className="text-2xl font-bold">{phase === 'failed' ? 'הטיול נוצר, בלי מקומות מומלצים' : phase === 'done' ? 'הטיול מוכן' : 'בונים את הטיול'}</h1>
        <p className="text-sm text-muted">
          {trip.days.length} ימים · {legs.map((l) => l.destination.name).join(' ו')} · קצב {PACE_LABEL[brief.pace]}
        </p>
      </div>
      {phase === 'failed' ? (
        <div className="flex flex-col gap-3">
          <p role="alert" className="rounded-card bg-raised p-3 text-sm leading-relaxed">
            לא הצלחנו להביא המלצות כרגע, אז הימים ריקים. שעות הנחיתה, הלינה והטיסה הביתה כבר בלו״ז, ואפשר להוסיף מקומות לכל יום.
          </p>
          <button type="button" onClick={() => navigate('/days')} className="h-[52px] rounded-2xl bg-accent text-base font-semibold text-on-accent">
            ללו״ז של כל הימים
          </button>
        </div>
      ) : (
        <ol aria-live="polite" className="mt-1 flex flex-col gap-2">
          {steps.map((s) => (
            <li key={s.title} className={cx('flex min-h-[54px] items-center gap-3 rounded-[14px] bg-surface px-3 py-2', s.active ? 'border-2 border-accent' : 'border border-border', !s.done && !s.active && 'opacity-60')}>
              {s.done ? (
                <span className="flex size-[26px] shrink-0 items-center justify-center rounded-full bg-accent text-on-accent">
                  <Check size={14} strokeWidth={3} aria-label="הושלם" />
                </span>
              ) : s.active ? (
                <span className="size-[26px] shrink-0 animate-spin rounded-full border-[3px] border-accent/25 border-t-accent motion-reduce:animate-none" aria-label="בעבודה" />
              ) : (
                <span className="size-[26px] shrink-0 rounded-full border-[1.5px] border-border-strong" aria-label="ממתין" />
              )}
              <span className="flex min-w-0 flex-col gap-px">
                <b className="text-sm">{s.title}</b>
                <span className="text-xs text-muted">{s.sub}</span>
              </span>
            </li>
          ))}
        </ol>
      )}
      <p className="text-center text-[13px] text-muted">אחר כך אפשר לשנות הכול: שעות, מקומות ולינה.</p>
    </div>
  )
}
