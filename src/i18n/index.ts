import { en } from './en'
import { he } from './he'

/**
 * The app's language: the device's, or the one chosen in the profile. It's fixed for the page's life –
 * changing it reloads the app – so module-level labels can read it directly.
 */
export type Lang = 'he' | 'en'
export type LangChoice = 'auto' | Lang

const KEY = 'trip-planner:lang'

export function langChoice(): LangChoice {
  try {
    const v = localStorage.getItem(KEY)
    return v === 'he' || v === 'en' ? v : 'auto'
  } catch {
    return 'auto'
  }
}

/** Hebrew on a Hebrew device, English on any other */
export function deviceLang(): Lang {
  const tag = typeof navigator === 'undefined' ? '' : (navigator.languages?.[0] ?? navigator.language ?? '')
  return /^(he|iw)\b/i.test(tag) ? 'he' : 'en'
}

export const LANG: Lang = (() => {
  const c = langChoice()
  return c === 'auto' ? deviceLang() : c
})()
export const isEn = LANG === 'en'
export const DIR: 'rtl' | 'ltr' = isEn ? 'ltr' : 'rtl'
/** For Intl dates and numbers */
export const LOCALE = isEn ? 'en-US' : 'he-IL'

export const APP_TITLE = isEn ? 'Trip planner' : 'מתכנן טיולים'
/** Between two places, in reading order: "Lisbon → Porto" / "ליסבון ← פורטו" */
export const ARROW = isEn ? '→' : '←'

/** All the text, in the current language */
export const T = isEn ? en : he

export function setLanguage(choice: LangChoice) {
  try {
    if (choice === 'auto') localStorage.removeItem(KEY)
    else localStorage.setItem(KEY, choice)
  } catch {
    // Without storage the choice lasts until the reload
  }
  location.reload()
}

/** Values saved in trips in Hebrew (transport, interests), shown in the current language */
export const tv = (value: string) => (isEn ? (en.values[value as keyof typeof en.values] ?? value) : value)
