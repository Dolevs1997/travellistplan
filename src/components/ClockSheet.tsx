import { useEffect, useRef, useState } from 'react'
import { Check, X } from 'lucide-react'
import { cx } from './ui'
import { T } from '../i18n'

const HOURS = Array.from({ length: 24 }, (_, h) => h)
const MINUTES = Array.from({ length: 12 }, (_, i) => i * 5)
const two = (n: number) => String(n).padStart(2, '0')

/** Pick a time by tapping: the hour, then the minutes (every 5). No typing */
export default function ClockSheet({ title, value, onSave, onClose }: { title: string; value: string; onSave: (v: string) => void; onClose: () => void }) {
  const [h0, m0] = value.split(':').map(Number)
  const [hour, setHour] = useState(Number.isFinite(h0) ? h0 : 12)
  const [minute, setMinute] = useState(Number.isFinite(m0) ? m0 : 0)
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

  // A pasted time like 10:07 keeps its minute among the choices
  const minutes = MINUTES.includes(minute) ? MINUTES : [...MINUTES, minute].sort((a, b) => a - b)
  const time = `${two(hour)}:${two(minute)}`
  const chip = (on: boolean) =>
    cx('flex h-11 items-center justify-center rounded-xl text-[15px] tabular-nums', on ? 'bg-accent font-bold text-on-accent' : 'border border-border bg-surface font-medium')

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center">
      <button type="button" aria-label={T.FlightsStep.k41} onClick={onClose} className="absolute inset-0 bg-[rgba(21,24,29,0.45)]" />
      <section ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-label={title} className="relative flex max-h-[94vh] w-full max-w-[560px] flex-col rounded-t-[28px] bg-bg outline-none">
        <div className="flex items-center justify-between gap-3 px-4 pt-4">
          <div className="flex items-baseline gap-2.5">
            <h2 className="text-lg font-bold">{title}</h2>
            <bdi dir="ltr" aria-live="polite" className="text-2xl font-bold text-accent tabular-nums">
              {time}
            </bdi>
          </div>
          <button type="button" aria-label={T.FlightsStep.k41} onClick={onClose} className="flex size-9 shrink-0 items-center justify-center rounded-full bg-raised">
            <X size={16} aria-hidden="true" />
          </button>
        </div>
        <div className="flex flex-col gap-3 overflow-y-auto px-4 pt-3 pb-4">
          <div role="radiogroup" aria-label={T.FlightsStep.k38} className="flex flex-col gap-1.5">
            <span className="text-[13px] font-semibold text-muted">{T.FlightsStep.k38}</span>
            <div dir="ltr" className="grid grid-cols-6 gap-1.5">
              {HOURS.map((h) => (
                <button key={h} type="button" role="radio" aria-checked={hour === h} onClick={() => setHour(h)} className={chip(hour === h)}>
                  {two(h)}
                </button>
              ))}
            </div>
          </div>
          <div role="radiogroup" aria-label={T.FlightsStep.k39} className="flex flex-col gap-1.5">
            <span className="text-[13px] font-semibold text-muted">{T.FlightsStep.k39}</span>
            <div dir="ltr" className="grid grid-cols-6 gap-1.5">
              {minutes.map((m) => (
                <button key={m} type="button" role="radio" aria-checked={minute === m} onClick={() => setMinute(m)} className={chip(minute === m)}>
                  {two(m)}
                </button>
              ))}
            </div>
          </div>
        </div>
        <div className="border-t border-border px-4 pt-3 pb-[max(16px,env(safe-area-inset-bottom))]">
          <button type="button" onClick={() => onSave(time)} className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent text-[15px] font-semibold text-on-accent">
            <Check size={18} aria-hidden="true" />
            {T.FlightsStep.k40(time)}
          </button>
        </div>
      </section>
    </div>
  )
}
