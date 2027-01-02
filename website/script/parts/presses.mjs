/**
 * Tells the website that a page was opened, or a way to download or a named link was pressed, and
 * nothing else. The maintainer's own browser, which the dashboard marks, and tests are left out.
 */
const COUNTER = '/api/presses'

const UNCOUNTED = 'longtake-uncounted'

export function countPresses() {
  if (navigator.webdriver || localStorage.getItem(UNCOUNTED)) return
  const { page } = document.documentElement.dataset
  if (page) navigator.sendBeacon(COUNTER, `page:${page}`)
  document.addEventListener('click', ({ target }) => {
    const what = target.closest('[data-counted]')?.dataset.counted
    if (what) navigator.sendBeacon(COUNTER, what)
  })
}
