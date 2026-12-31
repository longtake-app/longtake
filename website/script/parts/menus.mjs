/** The menu of languages goes when something else is meant. */
export function closeMenus() {
  const menus = [...document.querySelectorAll('.languages')]
  const close = (isLeft) => menus.filter(isLeft).forEach((menu) => (menu.open = false))
  document.addEventListener('pointerdown', ({ target }) => close((menu) => !menu.contains(target)))
  document.addEventListener('keydown', ({ key }) => key === 'Escape' && close(() => true))
}

/** The page that is open keeps its piece of the line. */
export function markPage() {
  for (const link of document.querySelectorAll('.top nav a')) {
    const { pathname } = new URL(link.href)
    if (location.pathname.startsWith(pathname)) link.setAttribute('aria-current', 'page')
  }
}
