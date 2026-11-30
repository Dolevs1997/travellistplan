import { useState } from 'react'
import { Globe, Map as MapIcon, Moon, RotateCcw, Sun } from 'lucide-react'
import { BottomNav, ScreenHeader, cx } from '../components/ui'
import { mockTrip } from '../data/mockTrip'
import { useTrip } from '../state/TripStore'
import { setTheme, useTheme, type Theme } from '../theme'
import { navigate } from '../router'
import { T, deviceLang, langChoice, setLanguage, type LangChoice } from '../i18n'

const THEMES: { id: Theme; label: string; icon: typeof Sun }[] = [
  { id: 'light', label: T.Profile.k17, icon: Sun },
  { id: 'dark', label: T.Profile.k16, icon: Moon },
]

export default function Profile() {
  const { dispatch } = useTrip()
  const theme = useTheme()
  const [done, setDone] = useState(false)

  return (
    <div className="mx-auto min-h-full max-w-[560px] px-5 pt-5 pb-[120px]">
      <div className="flex flex-col gap-5">
        <ScreenHeader eyebrow={T.Profile.k15} title={T.Profile.k14} />

        <section className="flex flex-col gap-3 rounded-phone border border-border bg-surface p-4" aria-labelledby="theme-title">
          <h2 id="theme-title" className="text-base font-semibold">
            {T.Profile.k13}
          </h2>
          <div role="radiogroup" aria-labelledby="theme-title" className="grid grid-cols-2 gap-2">
            {THEMES.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={theme === id}
                onClick={() => setTheme(id)}
                className={cx(
                  'flex h-12 items-center justify-center gap-2 rounded-tile border text-[15px] transition-colors duration-200 ease-out',
                  theme === id ? 'border-accent bg-accent font-semibold text-on-accent' : 'border-border bg-raised font-medium text-muted',
                )}
              >
                <Icon size={18} aria-hidden="true" />
                {label}
              </button>
            ))}
          </div>
        </section>

        <LanguageChoice />

        <dl className="flex flex-col rounded-phone border border-border bg-surface px-4 py-1.5">
          <Row label={T.Profile.k10} value={T.Profile.k9} />
          <Row label={T.Profile.k8} value={T.Profile.k7} last />
        </dl>

        <section className="flex flex-col gap-3 rounded-phone border border-border bg-surface p-4">
          <h2 className="text-base font-semibold">{T.Profile.k6}</h2>
          <p className="text-[13px] leading-relaxed text-muted">
            {T.Profile.k5}{mockTrip.name}{T.Profile.k4}
          </p>
          <button
            type="button"
            onClick={() => {
              dispatch({ type: 'setActiveTrip', tripId: mockTrip.id })
              navigate('/trip')
            }}
            className="flex h-12 items-center justify-center gap-2 rounded-tile bg-accent text-[15px] font-semibold text-on-accent"
          >
            <MapIcon size={18} aria-hidden="true" />
            {T.Profile.k3}
          </button>
          <button
            type="button"
            onClick={() => {
              dispatch({ type: 'reset' })
              setDone(true)
            }}
            className="flex h-12 items-center justify-center gap-2 rounded-tile border border-border-strong text-[15px] font-medium transition-colors duration-200 ease-out hover:bg-raised"
          >
            <RotateCcw size={18} aria-hidden="true" />
            {T.Profile.k2}
          </button>
          <p role="status" className="text-[13px] text-accent">
            {done ? T.Profile.k1 : ''}
          </p>
        </section>
      </div>
      <BottomNav active="profile" />
    </div>
  )
}

const LANG_NAME = { he: 'עברית', en: 'English' } as const

/** The app's language: the device's, or Hebrew or English. Changing it reloads the app */
function LanguageChoice() {
  const choice = langChoice()
  const options: { id: LangChoice; label: string; sub?: string; lang?: string }[] = [
    { id: 'auto', label: T.Profile.k18, sub: T.Profile.k19(LANG_NAME[deviceLang()]) },
    { id: 'he', label: LANG_NAME.he, lang: 'he' },
    { id: 'en', label: LANG_NAME.en, lang: 'en' },
  ]
  return (
    <section className="flex flex-col gap-3 rounded-phone border border-border bg-surface p-4" aria-labelledby="lang-title">
      <h2 id="lang-title" className="flex items-center gap-2 text-base font-semibold">
        <Globe size={18} aria-hidden="true" />
        {T.Profile.k12}
      </h2>
      <div role="radiogroup" aria-labelledby="lang-title" className="flex flex-col gap-2">
        {options.map((o) => (
          <button
            key={o.id}
            type="button"
            role="radio"
            aria-checked={choice === o.id}
            onClick={() => choice !== o.id && setLanguage(o.id)}
            className={cx('flex min-h-[54px] items-center gap-3 rounded-tile px-3 py-2 text-start', choice === o.id ? 'border-2 border-accent bg-accent/6' : 'border border-border bg-surface')}
          >
            <span className={cx('size-5 shrink-0 rounded-full', choice === o.id ? 'border-[6px] border-accent' : 'border-[1.5px] border-border-strong')} aria-hidden="true" />
            <span className="flex flex-col">
              <span lang={o.lang} className="text-[15px] font-semibold">
                {o.label}
              </span>
              {o.sub && <span className="text-xs text-muted">{o.sub}</span>}
            </span>
          </button>
        ))}
      </div>
      <p className="text-xs leading-relaxed text-muted">{T.Profile.k20}</p>
    </section>
  )
}

function Row({ label, value, last }: { label: string; value: string; last?: boolean }) {
  return (
    <div className={`flex min-h-[52px] items-center justify-between ${last ? '' : 'border-b border-border'}`}>
      <dt className="text-[15px]">{label}</dt>
      <dd className="text-[13px] text-muted">{value}</dd>
    </div>
  )
}
