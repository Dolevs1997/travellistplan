import { BedDouble, Car, Clock, IdCard, Luggage, Plane } from 'lucide-react'
import { clockOf, type DeparturePlan, type FlightRow, type FlightRowKind } from '../data/flightPlan'
import { cx } from './ui'
import { T } from '../i18n'

const ICON: Record<FlightRowKind, typeof Plane> = { plane: Plane, pass: IdCard, car: Car, bed: BedDouble, bag: Luggage }

/** Landing, the ride to where you sleep, checking out and the flight home: fixed points of the first and last day */
export default function FlightRows({ rows, label, edit }: { rows: FlightRow[]; label: string; /** A link to change the flight times, on the flight's card */ edit?: string }) {
  if (!rows.length) return null
  return (
    <ol aria-label={label} className="flex flex-col">
      {rows.map((r, i) => {
        const Icon = ICON[r.kind]
        const stay = r.kind === 'bed' || r.kind === 'bag'
        return r.card ? (
          <li key={i} className="my-[3px] flex items-center gap-3 rounded-2xl border border-border bg-surface px-3 py-2.5">
            <bdi dir="ltr" className="w-[46px] shrink-0 text-sm font-bold">
              {clockOf(r.time)}
            </bdi>
            <span className={cx('flex size-[34px] shrink-0 items-center justify-center rounded-[10px]', stay ? 'bg-accent-2/12 text-accent-2' : 'bg-accent/12 text-accent')}>
              <Icon size={18} aria-hidden="true" />
            </span>
            <span className="flex min-w-0 flex-1 flex-col gap-px">
              <span className="truncate text-[15px] font-semibold">
                <bdi>{r.title}</bdi>
              </span>
              {r.sub && (
                <span className="truncate text-xs text-muted">
                  <bdi>{r.sub}</bdi>
                </span>
              )}
            </span>
            {edit && r.kind === 'plane' && (
              <a href={edit} aria-label={T.EditFlights.k1} className="flex h-9 shrink-0 items-center rounded-[10px] border border-border-strong px-2.5 text-[13px] font-semibold text-accent">
                {T.EditFlights.k25}
              </a>
            )}
          </li>
        ) : (
          <li key={i} className="flex items-center gap-3 px-3 py-2">
            <bdi dir="ltr" className="w-[46px] shrink-0 text-sm font-bold">
              {clockOf(r.time)}
            </bdi>
            <Icon size={16} className="ms-[9px] me-[9px] shrink-0 text-accent" aria-hidden="true" />
            <span className="flex min-w-0 flex-col">
              <span className="text-sm font-semibold text-accent">{r.title}</span>
              <span className="text-xs text-muted">{r.sub}</span>
            </span>
          </li>
        )
      })}
    </ol>
  )
}

/** An early flight home, at the end of the day before: when it takes off and when to leave the hotel */
export function FlightTomorrow({ early, edit }: { early: NonNullable<DeparturePlan['early']>; edit?: string }) {
  const at = (min: number) => `\u2066${clockOf(min)}\u2069`
  return (
    <article aria-label={T.flightPlan.k27(clockOf(early.takeoff))} className="flex flex-col gap-2.5 rounded-card bg-text p-3.5 text-bg">
      <div className="flex items-center gap-2.5">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-bg/12">
          <Plane size={18} aria-hidden="true" />
        </span>
        <div className="flex min-w-0 flex-col gap-0.5">
          <span className="text-[15px] font-bold">{T.flightPlan.k27(at(early.takeoff))}</span>
          {early.flightNo && (
            <bdi dir="ltr" className="text-xs opacity-70">
              {early.flightNo}
            </bdi>
          )}
        </div>
        {edit && (
          <a href={edit} aria-label={T.EditFlights.k1} className="ms-auto flex h-9 shrink-0 items-center rounded-[10px] border border-bg/30 px-2.5 text-[13px] font-semibold">
            {T.EditFlights.k25}
          </a>
        )}
      </div>
      <div className="flex items-center gap-2 rounded-xl bg-bg/8 px-2.5 py-2 text-[13px]">
        <Clock size={15} aria-hidden="true" />
        <span>{T.flightPlan.k28(at(early.leave), early.drive)}</span>
      </div>
    </article>
  )
}
