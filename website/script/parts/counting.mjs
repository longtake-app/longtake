const COUNTING = 1200

/** "180 fps" counts up to itself once, when it comes into sight. */
export function countUp(places) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const watcher = new IntersectionObserver(
    (entries) => {
      for (const { isIntersecting, target } of entries) {
        if (!isIntersecting) continue
        watcher.unobserve(target)
        count(target)
      }
    },
    { threshold: 0.6 },
  )
  places.forEach((place) => watcher.observe(place))
}

function count(place) {
  const whole = place.textContent
  const number = Number(/\d+/.exec(whole)?.[0])
  if (!number) return
  const began = performance.now()
  // As wide as at the end, so that nothing beside it moves.
  place.style.minWidth = `${place.offsetWidth}px`
  const step = (now) => {
    const share = Math.min(1, (now - began) / COUNTING)
    place.textContent = whole.replace(/\d+/, Math.round(number * (1 - (1 - share) ** 4)))
    if (share < 1) requestAnimationFrame(step)
  }
  requestAnimationFrame(step)
}
