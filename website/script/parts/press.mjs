/**
 * What is pressed sinks a little and comes back softly, and light spreads from the finger.
 * A quick touch is over before the way down is: the way back waits for it, or it would jolt.
 */
const SUNK = 0.965
const SINKS = { duration: 150, easing: 'cubic-bezier(0.3, 0, 0.3, 1)', fill: 'forwards' }
const RISES = { duration: 480, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
const SPREADS = { duration: 620, easing: 'cubic-bezier(0.2, 0.6, 0.2, 1)', fill: 'forwards' }
const FADES = { duration: 520, easing: 'ease-out', fill: 'forwards' }
const ENDS = ['pointerup', 'pointercancel', 'blur']

/** A circle around the finger that reaches the farthest corner. */
function lightIn(button, { clientX, clientY }) {
  const { left, top, width, height } = button.getBoundingClientRect()
  const [x, y] = [clientX - left, clientY - top]
  const reach = Math.hypot(Math.max(x, width - x), Math.max(y, height - y))
  const light = document.createElement('i')
  light.className = 'glow'
  light.ariaHidden = 'true'
  const [start, size] = [[x - reach, y - reach], `${reach * 2}px`]
  Object.assign(light.style, { left: `${start[0]}px`, top: `${start[1]}px` })
  Object.assign(light.style, { width: size, height: size })
  button.append(light)
  return light
}

function press(button, event) {
  const light = lightIn(button, event)
  light.animate({ transform: ['scale(0.1)', 'none'] }, SPREADS)
  // From where it is now: it may still be on its way back from the press before.
  const sinking = button.animate({ scale: [getComputedStyle(button).scale, SUNK] }, SINKS)
  const gone = new AbortController()
  const release = async () => {
    gone.abort()
    light.animate({ opacity: 0 }, FADES).finished.then(() => light.remove())
    await sinking.finished
    button.animate({ scale: [SUNK, 1] }, RISES)
    sinking.cancel()
  }
  for (const end of ENDS) addEventListener(end, release, { signal: gone.signal })
}

export function movePressed(places) {
  const littleMotion = matchMedia('(prefers-reduced-motion: reduce)')
  document.addEventListener('pointerdown', (event) => {
    const button = event.target.closest(places)
    if (button && event.button === 0 && !littleMotion.matches) press(button, event)
  })
}
