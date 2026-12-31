const LEAVING = 190

/** A page of this website that opens in the same tab, and not a place on this one. */
function isOtherPage(link, event) {
  const isPlain = !(event.metaKey || event.ctrlKey || event.shiftKey || event.button)
  const { origin, pathname } = new URL(link.href, location.href)
  return isPlain && !link.target && origin === location.origin && pathname !== location.pathname
}

/** Browsers without transitions between pages: the page leaves first, and the next one arrives. */
export function movePages() {
  const root = document.documentElement
  if ('CSSViewTransitionRule' in globalThis) return
  root.classList.add('has-no-transitions')
  document.addEventListener('click', (event) => {
    const link = event.target.closest('a[href]')
    if (event.defaultPrevented || !link || !isOtherPage(link, event)) return
    event.preventDefault()
    root.classList.add('is-leaving')
    setTimeout(() => location.assign(link.href), LEAVING)
  })
  // Somebody who comes back finds the page as it was, and not on its way out.
  addEventListener('pageshow', () => root.classList.remove('is-leaving'))
}
