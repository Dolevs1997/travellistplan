import { useSyncExternalStore } from 'react'

/** Show each stop's exact start and end, or (the default) only its part of the day and how long it takes */
const KEY = 'trip-planner:exact-times'
const listeners = new Set<() => void>()

const read = () => {
  try {
    return localStorage.getItem(KEY) === '1'
  } catch {
    return false
  }
}

export function setExactTimes(on: boolean) {
  try {
    if (on) localStorage.setItem(KEY, '1')
    else localStorage.removeItem(KEY)
  } catch {
    // Private mode: the choice lasts until the page closes
  }
  listeners.forEach((l) => l())
}

const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}

export const useExactTimes = () => useSyncExternalStore(subscribe, read, () => false)
