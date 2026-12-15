/**
 * Outside links in the installed app. A link that asks for a new tab leaves the app for the full browser
 * (on Android, Chrome with its own tabs), and getting back means finding the app again. Opened in the same
 * window instead, the phone shows the site over the app with a close button, and closing it returns to the
 * app where you were. On a computer they open in a window beside the app (see openBeside).
 */

const installed = () =>
  window.matchMedia('(display-mode: standalone)').matches ||
  window.matchMedia('(display-mode: fullscreen)').matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true

/** iPhone opens outside links of an installed app in Safari either way; only Android gets the window over the app */
const android = () => /android/i.test(navigator.userAgent)

/** A computer: a mouse and a wide screen (not a phone or tablet) */
const computer = () => window.matchMedia('(pointer: fine)').matches && window.screen.availWidth >= 1024

/**
 * On a computer, an outside site opens in its own window beside the app instead of a new tab:
 * the app stays in view, and closing that window (its X) brings you straight back.
 * Reuses one window, so a second search replaces the first. False if the browser blocked it.
 */
function openBeside(url: string) {
  const screenLeft = (window.screen as Screen & { availLeft?: number }).availLeft ?? 0
  const screenTop = (window.screen as Screen & { availTop?: number }).availTop ?? 0
  const width = Math.round(Math.min(1200, Math.max(720, window.screen.availWidth * 0.62)))
  const height = window.screen.availHeight - 40
  const left = screenLeft + window.screen.availWidth - width
  const win = window.open(url, 'trip-planner-outside', `popup,width=${width},height=${height},left=${left},top=${screenTop + 20}`)
  if (!win) return false
  win.focus()
  return true
}

export function openOutsideLinksOverApp() {
  document.addEventListener(
    'click',
    (e) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
      const a = (e.target as Element | null)?.closest?.('a[target="_blank"]') as HTMLAnchorElement | null
      if (!a || !/^https?:/.test(a.href) || new URL(a.href).origin === location.origin) return
      const url = a.href
      if (computer()) {
        // Opened now, inside the click, so the pop-up blocker allows it
        if (openBeside(url)) e.preventDefault()
        return
      }
      if (!installed() || !android()) return
      e.preventDefault()
      // After the tap's own handlers (one of them remembers a flight search was opened)
      window.setTimeout(() => window.location.assign(url), 0)
    },
    true,
  )
}
