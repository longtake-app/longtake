/**
 * The film of the first page plays by itself while it is in sight, and says which part is shown.
 * Whoever asked their system for little motion sees a picture, and starts it with the button.
 */
export function playClip(clip) {
  const film = clip.querySelector('video')
  const button = clip.querySelector('.clip-frame button')
  const steps = [...clip.querySelectorAll('li button')]
  let isWanted = !matchMedia('(prefers-reduced-motion: reduce)').matches
  let isInSight = false

  function show() {
    for (const step of steps) {
      const [from, until] = [Number(step.dataset.from), Number(step.dataset.until)]
      const share = (film.currentTime - from) / (until - from)
      step.style.setProperty('--share', Math.min(1, Math.max(0, share)).toFixed(4))
      step.toggleAttribute('aria-current', share >= 0 && share < 1)
    }
  }

  function follow() {
    show()
    if (!film.paused) requestAnimationFrame(follow)
  }

  /** A browser that saves power may refuse, and then the button is there to be pressed. */
  function begin() {
    film.play().catch(() => {
      isWanted = false
      label()
    })
  }

  function label() {
    clip.toggleAttribute('data-paused', !isWanted)
    button.ariaLabel = isWanted ? button.dataset.pause : button.dataset.play
  }

  function decide() {
    label()
    if (isWanted && isInSight) begin()
    else film.pause()
  }

  button.hidden = false
  button.addEventListener('click', () => {
    isWanted = !isWanted
    decide()
  })
  for (const step of steps) {
    step.addEventListener('click', () => {
      film.currentTime = Number(step.dataset.from)
      isWanted = true
      decide()
    })
  }
  film.addEventListener('play', follow)
  film.addEventListener('seeked', show)
  new IntersectionObserver(([{ isIntersecting }]) => {
    isInSight = isIntersecting
    decide()
  }).observe(film)
}
