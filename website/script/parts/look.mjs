const KEPT_AS = 'tsd-theme'
const root = document.documentElement
const system = matchMedia('(prefers-color-scheme: dark)')

const isDark = () => (root.dataset.theme ? root.dataset.theme === 'dark' : system.matches)

/** Whoever chooses what the system has follows the system again. */
function keep(dark) {
  const isLikeSystem = dark === system.matches
  const name = dark ? 'dark' : 'light'
  localStorage.setItem(KEPT_AS, isLikeSystem ? 'os' : name)
  if (isLikeSystem) delete root.dataset.theme
  else root.dataset.theme = name
}

/** The other look spreads from the button over the page. */
export function offerLook(button) {
  const show = () => {
    button.setAttribute('aria-pressed', isDark())
    const paper = getComputedStyle(document.body).backgroundColor
    document.querySelector('meta[name="theme-color"]').content = paper
  }
  const change = () => {
    keep(!isDark())
    show()
  }
  button.hidden = false
  show()
  system.addEventListener('change', show)
  button.addEventListener('click', async () => {
    const isStill = matchMedia('(prefers-reduced-motion: reduce)').matches
    if (!document.startViewTransition || isStill) return change()
    const { left, top, width, height } = button.getBoundingClientRect()
    const [x, y] = [left + width / 2, top + height / 2]
    const reach = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))
    root.classList.add('changes-look')
    const transition = document.startViewTransition(change)
    await transition.ready
    root.animate(
      { clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${reach}px at ${x}px ${y}px)`] },
      {
        duration: 620,
        easing: 'cubic-bezier(0.32, 0.72, 0, 1)',
        pseudoElement: '::view-transition-new(root)',
      },
    )
    await transition.finished
    root.classList.remove('changes-look')
  })
}
