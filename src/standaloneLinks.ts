/**
 * Outside links in the installed app. A link that asks for a new tab leaves the app for the full browser
 * (on Android, Chrome with its own tabs), and getting back means finding the app again. Opened in the same
 * window instead, the phone shows the site over the app with a close button, and closing it returns to the
 * app where you were. In a browser tab nothing changes: links still open a new tab.
 */

const installed = () =>
  window.matchMedia('(display-mode: standalone)').matches ||
  window.matchMedia('(display-mode: fullscreen)').matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true

/** iPhone opens outside links of an installed app in Safari either way; only Android gets the window over the app */
const android = () => /android/i.test(navigator.userAgent)

export function openOutsideLinksOverApp() {
  document.addEventListener(
    'click',
    (e) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
      if (!installed() || !android()) return
      const a = (e.target as Element | null)?.closest?.('a[target="_blank"]') as HTMLAnchorElement | null
      if (!a || !/^https?:/.test(a.href) || new URL(a.href).origin === location.origin) return
      e.preventDefault()
      const url = a.href
      // After the tap's own handlers (one of them remembers a flight search was opened)
      window.setTimeout(() => window.location.assign(url), 0)
    },
    true,
  )
}
