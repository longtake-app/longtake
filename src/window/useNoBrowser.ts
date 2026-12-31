import { useEffect } from 'react'

/** What a browser does with these would tear the window down, or show that there is one. */
const BROWSER_KEYS = ['F3', 'F5', 'F7', 'F12', 'BrowserBack', 'BrowserForward', 'BrowserRefresh']
const BROWSER_LETTERS = ['r', 'p', 'f', 'g', 'j', 'u', 's', '+', '-', '=', '0']

function isOfBrowser({ key: pressed, ctrlKey, altKey }: KeyboardEvent): boolean {
  if (BROWSER_KEYS.includes(pressed)) return true
  if (altKey) return pressed === 'ArrowLeft' || pressed === 'ArrowRight'
  return ctrlKey && BROWSER_LETTERS.includes(pressed.toLowerCase())
}

/**
 * The page is a program and not a website: no reloading, no printing, no zooming, no menu of the
 * browser. The web view is told the same when it is made; this holds where it is not heard.
 */
export function useNoBrowser(): void {
  useEffect(() => {
    // Whoever hears the key after this still gets it: only what the browser makes of it is gone.
    const holdKey = (event: KeyboardEvent) => isOfBrowser(event) && event.preventDefault()
    const holdZoom = (event: WheelEvent) => event.ctrlKey && event.preventDefault()
    const holdMenu = (event: MouseEvent) => {
      const isField = event.target instanceof HTMLInputElement
      if (!isField) event.preventDefault()
    }
    const options = { capture: true, passive: false }
    window.addEventListener('keydown', holdKey, options)
    window.addEventListener('wheel', holdZoom, options)
    window.addEventListener('contextmenu', holdMenu, options)
    return () => {
      window.removeEventListener('keydown', holdKey, options)
      window.removeEventListener('wheel', holdZoom, options)
      window.removeEventListener('contextmenu', holdMenu, options)
    }
  }, [])
}
