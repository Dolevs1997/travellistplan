import { useEffect, useRef, useState } from 'react'
import { Check, X } from 'lucide-react'
import { fromEur, money, savedCurrency, toEur, type Currency } from '../data/budget'
import { cx } from './ui'
import { T } from '../i18n'

export interface BookedInput {
  name: string
  /** Euros */
  amount: number
  ref?: string
  address?: string
}

const field = 'h-12 rounded-[13px] border border-border-strong bg-surface px-3 text-[15px] text-text outline-none focus:border-accent'

/**
 * "Booked": what was booked, how much was paid and the booking number. Saving puts the amount in the budget
 * as paid before the trip; with no amount the estimate goes in until the real price is entered.
 */
export default function BookedSheet(p: {
  what: string
  sub: string
  name: string
  /** Euros; the amount already entered, when editing */
  amount?: number
  estimate?: number
  category: string
  bookingRef?: string
  /** Ask for an address (a place to stay) */
  address?: string | null
  onSave: (v: BookedInput) => void
  onUnmark?: () => void
  onClose: () => void
}) {
  const [cur, setCur] = useState<Currency>(savedCurrency)
  const [name, setName] = useState(p.name)
  const [amount, setAmount] = useState(p.amount ? String(Math.round(fromEur(p.amount, cur))) : '')
  const [ref, setRef] = useState(p.bookingRef ?? '')
  const [address, setAddress] = useState(p.address ?? '')
  const box = useRef<HTMLElement>(null)
  const value = Number(amount.replace(/,/g, ''))
  const eur = value > 0 ? toEur(value, cur) : (p.estimate ?? 0)
  const valid = name.trim().length > 0 && eur > 0

  const close = useRef(p.onClose)
  useEffect(() => {
    close.current = p.onClose
  })
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close.current()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const switchCur = (c: Currency) => {
    if (c === cur) return
    if (value > 0) setAmount(String(Math.round(fromEur(toEur(value, cur), c))))
    setCur(c)
  }

  const save = () => valid && p.onSave({ name: name.trim(), amount: Math.round(eur * 100) / 100, ref: ref.trim() || undefined, address: p.address == null ? undefined : address.trim() || undefined })

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center">
      <button type="button" aria-label={T.BookingList.k43} onClick={p.onClose} className="absolute inset-0 bg-[rgba(21,24,29,0.45)]" />
      <section ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-label={T.BookingList.k31(p.what)} className="relative flex max-h-[92vh] w-full max-w-[560px] flex-col rounded-t-[28px] bg-bg outline-none">
        <div className="flex items-start justify-between gap-3 px-4 pt-4">
          <div className="flex min-w-0 flex-col gap-0.5">
            <h2 className="truncate text-lg font-bold">{T.BookingList.k31(p.what)}</h2>
            <span className="text-[13px] text-muted">{p.sub}</span>
          </div>
          <button type="button" aria-label={T.BookingList.k43} onClick={p.onClose} className="flex size-9 shrink-0 items-center justify-center rounded-full bg-raised">
            <X size={16} aria-hidden="true" />
          </button>
        </div>
        <div className="flex flex-col gap-3.5 overflow-y-auto px-4 pt-3 pb-4">
          <label className="flex flex-col gap-1 text-[13px] font-semibold text-muted">
            {p.address == null ? T.BookingList.k45 : T.BookingList.k32}
            <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" className={field} />
          </label>

          <div className="flex flex-col gap-1 text-[13px] font-semibold text-muted">
            <label htmlFor="paid-amount">{T.BookingList.k33}</label>
            <div className="flex items-center gap-2">
              <span className="flex h-14 min-w-0 flex-1 items-center gap-2 rounded-2xl border-2 border-accent bg-surface px-3.5">
                <span className="text-xl font-bold text-muted">{cur === 'ILS' ? '₪' : '€'}</span>
                <input
                  id="paid-amount"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value.replace(/[^\d,]/g, ''))}
                  inputMode="numeric"
                  placeholder={p.estimate ? String(Math.round(fromEur(p.estimate, cur))) : '0'}
                  autoFocus
                  className="min-w-0 flex-1 bg-transparent text-2xl font-bold text-text outline-none placeholder:font-semibold placeholder:text-muted/60"
                />
              </span>
              <div role="group" aria-label={T.Budget.k19} className="flex shrink-0 rounded-xl bg-raised p-[3px]">
                {(['ILS', 'EUR'] as const).map((c) => (
                  <button
                    key={c}
                    type="button"
                    aria-pressed={cur === c}
                    onClick={() => switchCur(c)}
                    className={cx('h-11 w-11 rounded-[9px] text-[15px]', cur === c ? 'bg-surface font-semibold text-text shadow-[0_1px_3px_rgba(21,24,29,0.1)]' : 'font-medium text-muted')}
                  >
                    {c === 'ILS' ? '₪' : '€'}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <label className="flex flex-col gap-1 text-[13px] font-semibold text-muted">
            <span>
              {T.BookingList.k34} <span className="font-normal">· {T.BookingList.k35}</span>
            </span>
            <input value={ref} onChange={(e) => setRef(e.target.value)} dir="ltr" autoComplete="off" className={cx(field, 'text-start')} />
          </label>

          <p className="rounded-[13px] bg-accent/10 px-3 py-2.5 text-[13px] leading-relaxed text-accent">
            {p.estimate ? T.BookingList.k36(money(p.estimate, cur), p.category) : T.BookingList.k47(p.category)}
          </p>

          {p.address != null && (
            <label className="flex flex-col gap-1 text-[13px] font-semibold text-muted">
              {T.BookingList.k37}
              <input value={address} onChange={(e) => setAddress(e.target.value)} autoComplete="off" className={field} />
            </label>
          )}
        </div>
        <div className="flex gap-2 border-t border-border px-4 pt-3 pb-[max(16px,env(safe-area-inset-bottom))]">
          <button type="button" disabled={!valid} onClick={save} className="flex h-12 flex-1 items-center justify-center gap-2 rounded-2xl bg-accent text-[15px] font-semibold text-on-accent disabled:opacity-40">
            <Check size={18} aria-hidden="true" />
            {T.BookingList.k38}
          </button>
          {p.onUnmark && (
            <button type="button" onClick={p.onUnmark} className="h-12 shrink-0 rounded-2xl border border-border-strong px-3 text-[13px] font-semibold text-accent-2">
              {T.BookingList.k46}
            </button>
          )}
        </div>
      </section>
    </div>
  )
}
