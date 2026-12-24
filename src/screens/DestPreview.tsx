import { useEffect, useState } from 'react'
import { Lightbulb, MapPin, Plane, Sparkles } from 'lucide-react'
import { PlaceGallery } from '../components/PlaceInfo'
import PlaceMap from '../components/PlaceMap'
import { useCityPhoto } from '../data/cityPhoto'
import { explore, type ExplorePlace } from '../data/explore'
import { googlePhoto } from '../data/lodging'
import type { Photo } from '../data/placeFull'
import { idea, inSeason, seasonLabel, type Idea } from '../data/seasonal'
import { navigate } from '../router'
import { startWizard } from './TripWizard'
import { T } from '../i18n'

const back = () => (window.history.length > 1 ? window.history.back() : navigate('/'))

/**
 * A destination from the home screen's "in season" cards, before there is a trip to it:
 * photos, a short hand-written about, why this season, popular places (Google) and tips – and a way in.
 */
export default function DestPreview({ id }: { id: string }) {
  const it = idea(id)
  if (!it)
    return (
      <div className="mx-auto flex max-w-[560px] flex-col items-center gap-4 px-5 pt-16 text-center">
        <p className="text-muted">{T.Dest.k27}</p>
        <button type="button" onClick={back} className="h-11 rounded-tile bg-accent px-5 font-semibold text-on-accent">
          {T.Dest.k18}
        </button>
      </div>
    )
  return <Preview it={it} />
}

function Preview({ it }: { it: Idea }) {
  const city = useCityPhoto(it.dest)
  const [places, setPlaces] = useState<ExplorePlace[] | null | undefined>(undefined)
  const [all, setAll] = useState(false)

  useEffect(() => {
    let live = true
    const radius = it.dest.zoom >= 11 ? 5000 : 15000
    explore({ cat: 'top' }, { center: { lat: it.dest.lat, lng: it.dest.lng }, radius })
      .then((ps) => live && setPlaces(ps.filter((p) => !p.types.includes('lodging')).slice(0, 9)))
      .catch(() => live && setPlaces(null))
    return () => {
      live = false
    }
  }, [it])

  const photos: Photo[] = [
    ...(city ? [{ src: city.src, credit: 'Wikipedia', creditUrl: city.page }] : []),
    ...(places ?? []).filter((p) => p.photo).slice(0, 5).map((p) => ({ src: googlePhoto(p.photo!, 960), credit: p.photoAuthor, creditUrl: p.photoAuthorUrl })),
  ]
  const shown = (places ?? []).slice(0, all ? 9 : 5)
  const [first, ...rest] = shown

  return (
    <div className="mx-auto flex min-h-full max-w-[560px] flex-col pb-36">
      <PlaceGallery photos={photos} name={it.dest.name} onBack={back} fallback={<PlaceMap lat={it.dest.lat} lng={it.dest.lng} />} />

      <div className="flex flex-col gap-[22px] px-5 pt-5">
        <header className="flex flex-col items-start gap-1.5">
          <span className="flex h-7 items-center gap-1.5 rounded-full bg-accent/10 px-3 text-[13px] font-semibold text-accent">
            <Sparkles size={14} aria-hidden="true" />
            {inSeason(it) ? `${T.Dest.k2} · ${seasonLabel(it)}` : seasonLabel(it)}
          </span>
          <h1 className="text-[36px] leading-tight font-extrabold">{it.dest.name}</h1>
          <span className="text-[15px] text-muted">{it.dest.country}</span>
        </header>

        <dl className="grid grid-cols-3 gap-2">
          <Fact label={T.Dest.k3} value={it.flight} />
          <Fact label={T.Dest.k4} value={it.currency} />
          <Fact label={T.Dest.k5} value={it.days} />
        </dl>

        <section aria-labelledby="dest-about" className="flex flex-col gap-2">
          <h2 id="dest-about" className="text-lg font-semibold">
            {T.Dest.k6}
          </h2>
          <p className="text-[15px] leading-relaxed">{it.about}</p>
        </section>

        <section aria-labelledby="dest-why" className="flex flex-col gap-2.5 rounded-[20px] border border-accent-2/30 bg-accent-2/8 p-4">
          <h2 id="dest-why" className="text-base font-semibold text-accent-2">
            {T.Dest.k7(seasonLabel(it))}
          </h2>
          <ul className="flex flex-col gap-2 text-[14px] leading-snug">
            {it.why.map((w) => (
              <li key={w} className="flex gap-2">
                <span aria-hidden="true" className="mt-[7px] size-1.5 shrink-0 rounded-full bg-accent-2" />
                {w}
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="dest-places" className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <div className="flex flex-col gap-0.5">
              <h2 id="dest-places" className="text-lg font-semibold">
                {T.Dest.k8}
              </h2>
              <span className="text-xs text-muted">{T.Dest.k9}</span>
            </div>
            {places && places.length > 5 && (
              <button type="button" onClick={() => setAll((a) => !a)} className="flex min-h-11 items-center text-[13px] font-medium text-accent">
                {all ? T.Dest.k14 : T.Dest.k10}
              </button>
            )}
          </div>
          {places === undefined && (
            <p role="status" className="py-6 text-center text-sm text-muted">
              {T.Dest.k15}
            </p>
          )}
          {(places === null || places?.length === 0) && <p className="py-4 text-center text-sm text-muted">{T.Dest.k16}</p>}
          {first && <PlaceCard place={first} dest={it.id} big />}
          {rest.length > 0 && (
            <div className="grid grid-cols-2 gap-2.5">
              {rest.map((p) => (
                <PlaceCard key={p.id} place={p} dest={it.id} />
              ))}
            </div>
          )}
        </section>

        <section aria-labelledby="dest-tips" className="flex flex-col rounded-[20px] border border-border bg-surface p-4">
          <div className="flex items-center gap-2 pb-1.5">
            <Lightbulb size={18} className="text-accent" aria-hidden="true" />
            <h2 id="dest-tips" className="text-[17px] font-semibold">
              {T.Dest.k11(it.dest.name)}
            </h2>
          </div>
          {it.tips.map((tip) => (
            <p key={tip} className="border-t border-border py-2.5 text-[14px] leading-relaxed last:pb-0">
              {tip}
            </p>
          ))}
        </section>

        <p className="text-center text-[11px] text-muted">{T.Dest.k19}</p>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-30 mx-auto flex max-w-[560px] flex-col gap-1.5 border-t border-border bg-surface px-5 pt-3 pb-[max(18px,env(safe-area-inset-bottom))] shadow-[0_-8px_24px_rgba(21,24,29,0.06)]">
        <button
          type="button"
          onClick={() => startWizard(it.dest)}
          className="flex h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-accent text-base font-semibold text-on-accent"
        >
          <Plane size={20} aria-hidden="true" />
          {T.Dest.k12(it.dest.name)}
        </button>
        <span className="text-center text-xs text-muted">{T.Dest.k13}</span>
      </div>
    </div>
  )
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col-reverse gap-0.5 rounded-[14px] border border-border bg-surface px-3 py-2.5">
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="text-[15px] font-semibold">{value}</dd>
    </div>
  )
}

/** A popular place as a photo card; opens its page without a trip */
function PlaceCard({ place: p, dest, big }: { place: ExplorePlace; dest: string; big?: boolean }) {
  const [failed, setFailed] = useState(false)
  const line = [p.rating ? `★ ${p.rating.toFixed(1)}` : '', p.typeLabel ?? ''].filter(Boolean).join(' · ')
  return (
    <a
      href={`#/dest/${dest}/spot/${encodeURIComponent(p.id)}`}
      className={`relative block overflow-hidden text-white ${big ? 'h-[196px] rounded-[20px]' : 'h-[170px] rounded-[18px]'}`}
    >
      {p.photo && !failed ? (
        <img src={googlePhoto(p.photo, big ? 960 : 480)} alt="" loading="lazy" onError={() => setFailed(true)} className="absolute inset-0 size-full object-cover" />
      ) : (
        <span className="absolute inset-0 flex items-center justify-center bg-water text-accent" aria-hidden="true">
          <MapPin size={28} />
        </span>
      )}
      <span className="absolute inset-0 bg-[linear-gradient(to_top,rgba(12,14,18,0.86)_0%,rgba(12,14,18,0.5)_40%,rgba(12,14,18,0)_70%)]" aria-hidden="true" />
      {big && (
        <span className="absolute top-2.5 start-2.5 flex h-6 items-center rounded-full bg-white px-2.5 text-[11px] font-semibold text-[#15181D]">{T.Dest.k17}</span>
      )}
      <span className="absolute inset-x-3 bottom-2.5 flex flex-col gap-0.5">
        <span className={`${big ? 'text-xl' : 'text-[15px] leading-tight'} font-bold`}>{p.name}</span>
        {line && <span className="text-xs text-white/90">{line}</span>}
      </span>
    </a>
  )
}
