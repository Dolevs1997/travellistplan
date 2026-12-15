import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react'
import { Check, X } from 'lucide-react'
import { cx } from './ui'
import { T } from '../i18n'

const HOURS = Array.from({ length: 24 }, (_, h) => h)
const MINUTES = Array.from({ length: 12 }, (_, i) => i * 5)
const ROW = 44
const SHOWN = 5
const two = (n: number) => String(n).padStart(2, '0')

/** Pick a time by swiping two wheels, the hour and the minutes (every 5). No typing */
export default function ClockSheet({ title, value, onSave, onClose }: { title: string; value: string; onSave: (v: string) => void; onClose: () => void }) {
  const [h0, m0] = value.split(':').map(Number)
  const [hour, setHour] = useState(Number.isFinite(h0) ? h0 : 12)
  const [minute, setMinute] = useState(Number.isFinite(m0) ? m0 : 0)
  // A pasted time like 10:07 keeps its minute among the choices
  const [minutes] = useState(() => (MINUTES.includes(minute) ? MINUTES : [...MINUTES, minute].sort((a, b) => a - b)))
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

  const time = `${two(hour)}:${two(minute)}`
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center">
      <button type="button" aria-label={T.FlightsStep.k41} onClick={onClose} className="absolute inset-0 bg-[rgba(21,24,29,0.45)]" />
      <section ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-label={title} className="relative flex w-full max-w-[560px] flex-col rounded-t-[28px] bg-bg outline-none">
        <div className="flex items-center justify-between gap-3 px-4 pt-4">
          <h2 className="text-lg font-bold">{title}</h2>
          <button type="button" aria-label={T.FlightsStep.k41} onClick={onClose} className="flex size-9 shrink-0 items-center justify-center rounded-full bg-raised">
            <X size={16} aria-hidden="true" />
          </button>
        </div>
        <div dir="ltr" className="relative mx-auto my-3 flex items-center gap-2" style={{ height: ROW * SHOWN }}>
          <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 rounded-2xl bg-raised" style={{ top: ROW * 2, height: ROW }} />
          <Wheel label={T.FlightsStep.k38} values={HOURS} value={hour} onChange={setHour} />
          <span aria-hidden="true" className="relative text-2xl font-bold">
            :
          </span>
          <Wheel label={T.FlightsStep.k39} values={minutes} value={minute} onChange={setMinute} />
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

/** One column that snaps to a value as you swipe it; tapping a value or the arrow keys also move it */
function Wheel({ label, values, value, onChange }: { label: string; values: number[]; value: number; onChange: (v: number) => void }) {
  const box = useRef<HTMLDivElement>(null)
  const settle = useRef(0)
  const [live, setLive] = useState(Math.max(0, values.indexOf(value)))

  useEffect(() => {
    const el = box.current
    if (el) el.scrollTop = Math.max(0, values.indexOf(value)) * ROW
    // Only on opening: afterwards the wheel's own scroll is the source of the value
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  useEffect(() => () => window.clearTimeout(settle.current), [])

  const at = (top: number) => Math.min(values.length - 1, Math.max(0, Math.round(top / ROW)))
  const go = (i: number) => box.current?.scrollTo({ top: at(i * ROW) * ROW, behavior: 'smooth' })
  const onScroll = () => {
    const el = box.current
    if (!el) return
    setLive(at(el.scrollTop))
    window.clearTimeout(settle.current)
    settle.current = window.setTimeout(() => onChange(values[at(el.scrollTop)]), 90)
  }
  const onKey = (e: ReactKeyboardEvent) => {
    const step = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0
    if (!step) return
    e.preventDefault()
    go(live + step)
  }

  return (
    <div
      ref={box}
      role="listbox"
      tabIndex={0}
      aria-label={label}
      aria-activedescendant={`wheel-${label}-${values[live]}`}
      onScroll={onScroll}
      onKeyDown={onKey}
      className="relative w-[84px] snap-y snap-mandatory overflow-y-auto overscroll-contain rounded-2xl outline-none [scrollbar-width:none] focus-visible:ring-2 focus-visible:ring-accent [&::-webkit-scrollbar]:hidden"
      style={{ height: ROW * SHOWN, paddingBlock: ROW * 2 }}
    >
      {values.map((v, i) => (
        <div
          key={v}
          id={`wheel-${label}-${v}`}
          role="option"
          aria-selected={i === live}
          onClick={() => go(i)}
          className={cx('flex snap-center items-center justify-center tabular-nums', i === live ? 'text-[26px] font-bold text-text' : Math.abs(i - live) === 1 ? 'text-xl text-muted' : 'text-lg text-muted opacity-50')}
          style={{ height: ROW }}
        >
          {two(v)}
        </div>
      ))}
    </div>
  )
}
