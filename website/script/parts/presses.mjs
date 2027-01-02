/** Tells the website that a way to download or a named link was pressed, and nothing else. */
const COUNTER = '/api/presses'

export function countPresses() {
  document.addEventListener('click', ({ target }) => {
    const what = target.closest('[data-counted]')?.dataset.counted
    if (what) navigator.sendBeacon(COUNTER, what)
  })
}
