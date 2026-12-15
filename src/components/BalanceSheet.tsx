import { useEffect, useRef } from 'react'
import { Lock, X } from 'lucide-react'
import type { BalancePlan } from '../data/balance'
import { transitLabel } from '../data/helpers'
import { IconTile } from './ui'
import { T } from '../i18n'

/** What balancing the days would move, day by day, before saving it */
export default function BalanceSheet({ plan, onApply, onClose }: { plan: BalancePlan; onApply: () => void; onClose: () => void }) {
  const ref = useRef<HTMLElement>(null)
  const close = useRef(onClose)
  useEffect(() => {
    close.current = onClose
  })
  useEffect(() => {
    ref.current?.focus()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close.current()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const most = Math.max(1, ...plan.rows.flatMap((r) => [r.before, r.after]))
  const n = plan.moves.length
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center">
      <button type="button" aria-label={T.AllDays.k48} onClick={onClose} className="absolute inset-0 bg-[rgba(21,24,29,0.45)]" />
      <section ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-label={T.AllDays.k38} className="relative flex max-h-[90vh] w-full max-w-[560px] flex-col rounded-t-[28px] bg-bg outline-none">
        <div className="flex items-start justify-between gap-3 px-4 pt-4">
          <div className="flex flex-col gap-1">
            <h2 className="text-[22px] font-bold">{T.AllDays.k38}</h2>
            <p className="text-[13px] leading-snug text-muted">{T.AllDays.k39(n)}</p>
          </div>
          <button type="button" aria-label={T.AllDays.k48} onClick={onClose} className="flex size-9 shrink-0 items-center justify-center rounded-full bg-raised">
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        <div className="flex flex-col gap-3.5 overflow-y-auto px-4 pt-3.5 pb-3">
          <ul aria-label={T.AllDays.k40} className="flex flex-col gap-2.5 rounded-card border border-border bg-surface p-3">
            {plan.rows.map((r) => {
              const grew = r.after > r.before
              return (
                <li key={r.dayId} className="grid grid-cols-[92px_1fr_56px] items-center gap-2.5" aria-label={`${T.AllDays.k16} ${r.dayNumber}: ${T.AllDays.k52(r.before, r.after)}`}>
                  <span className="text-[13px] font-semibold">
                    {T.AllDays.k16} {r.dayNumber}
                    {r.last && ` · ${T.AllDays.k49}`}
                  </span>
                  <span className="relative h-2.5 overflow-hidden rounded-full bg-raised" aria-hidden="true">
                    <span className="absolute inset-y-0 start-0 rounded-full bg-accent" style={{ width: `${(r.after / most) * 100}%` }} />
                  </span>
                  <bdi dir="ltr" aria-hidden="true" className={grew ? 'text-end text-[13px] font-bold text-accent' : 'text-end text-[13px] text-muted'}>
                    {r.before} → {r.after}
                  </bdi>
                </li>
              )
            })}
          </ul>

          <div className="flex flex-col gap-2">
            <span className="text-[13px] font-bold text-muted">{T.AllDays.k41}</span>
            <ul className="flex flex-col gap-2">
              {plan.moves.map((m) => (
                <li key={m.stop.id} className="flex items-center gap-2.5 rounded-2xl border border-border bg-surface px-3 py-2.5">
                  <IconTile kind={m.stop.kind} size={40} />
                  <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="truncate text-[15px] font-semibold">{m.stop.name}</span>
                    <span className="truncate text-xs text-muted">{m.near ? T.AllDays.k42(m.near.name, transitLabel(m.near.transit)) : T.AllDays.k43}</span>
                  </div>
                  <span className="shrink-0 rounded-full bg-accent/12 px-2.5 py-1 text-xs font-semibold whitespace-nowrap text-accent">{T.AllDays.k44(m.fromDay, m.toDay)}</span>
                </li>
              ))}
            </ul>
          </div>

          <p className="flex items-start gap-2 text-xs leading-relaxed text-muted">
            <Lock size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
            {T.AllDays.k45}
          </p>
        </div>

        <div className="flex gap-2.5 border-t border-border px-4 pt-3 pb-[max(16px,env(safe-area-inset-bottom))]">
          <button type="button" onClick={onApply} className="h-12 flex-1 rounded-2xl bg-accent text-[15px] font-semibold text-on-accent">
            {T.AllDays.k46(n)}
          </button>
          <button type="button" onClick={onClose} className="h-12 rounded-2xl border border-border-strong bg-surface px-5 text-[15px] font-medium">
            {T.AllDays.k47}
          </button>
        </div>
      </section>
    </div>
  )
}
