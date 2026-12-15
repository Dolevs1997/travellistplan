import { useState } from 'react'
import { ClipboardPaste, Sparkles } from 'lucide-react'
import { nearestAirport } from '../data/airports'
import { hhmm, parseFlights, type ParsedFlights } from '../data/flightParse'
import type { Destination, TripFlights } from '../data/types'
import { T } from '../i18n'

/** Where the paste box is, so "back from the flight search" can bring you to it */
export const PASTE_ID = 'paste-confirmation'

/** The flight times a pasted confirmation gives, on top of what's there */
export function flightsFrom(p: ParsedFlights, f: TripFlights): TripFlights {
  if (!p.out && !p.back) return f
  const arrive = hhmm(p.out?.arr ?? p.out?.dep)
  const depart = hhmm(p.back?.dep)
  return {
    ...f,
    known: true,
    ...(arrive ? { arrive } : {}),
    ...(depart ? { depart } : {}),
    ...(p.out ? { arriveNo: p.out.no } : {}),
    ...(p.back ? { departNo: p.back.no } : {}),
  }
}

/** Paste the airline's email or booking summary: the flight numbers and times are read from it on the device */
export default function PasteFlights({ first, last, onParsed }: { first: Destination; last: Destination; onParsed: (p: ParsedFlights) => void }) {
  const [text, setText] = useState('')
  const [parsed, setParsed] = useState<ParsedFlights | null>(null)

  const read = (value: string) => {
    setText(value)
    if (!value.trim()) return setParsed(null)
    const p = parseFlights(value, nearestAirport(first)?.code, nearestAirport(last)?.code)
    setParsed(p)
    onParsed(p)
  }

  return (
    <>
      <label htmlFor={PASTE_ID} className="flex scroll-mt-4 flex-col gap-1.5 rounded-card border-[1.5px] border-dashed border-accent bg-accent/6 p-3">
        <span className="flex items-center gap-2 text-sm font-bold text-accent">
          <ClipboardPaste size={17} aria-hidden="true" />
          {T.EditFlights.k3}
        </span>
        <span className="text-xs leading-relaxed text-muted">{T.EditFlights.k4}</span>
        <textarea
          id={PASTE_ID}
          value={text}
          onChange={(e) => read(e.target.value)}
          rows={3}
          dir="ltr"
          spellCheck={false}
          placeholder="LY 383  TLV 06:40 → FCO 10:05"
          className="resize-none rounded-xl border border-border-strong bg-surface px-3 py-2 text-[13px] leading-relaxed text-text outline-none placeholder:text-muted focus:border-accent"
        />
      </label>
      {parsed && (
        <p role="status" className="flex gap-2 rounded-[14px] bg-accent/10 px-3 py-2.5 text-[13px] leading-relaxed text-accent">
          <Sparkles size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
          {parsed.out || parsed.back ? (
            <span>
              <b>{T.EditFlights.k5}</b>{' '}
              {[
                parsed.out && T.EditFlights.k6(parsed.out.no, hhmm(parsed.out.arr ?? parsed.out.dep) ?? '?', parsed.out.to ?? ''),
                parsed.back && T.EditFlights.k7(parsed.back.no, hhmm(parsed.back.dep) ?? '?', parsed.back.from ?? ''),
              ]
                .filter(Boolean)
                .join(' · ')}
              . {T.EditFlights.k8}
            </span>
          ) : (
            <span>{T.EditFlights.k9}</span>
          )}
        </p>
      )}
    </>
  )
}
