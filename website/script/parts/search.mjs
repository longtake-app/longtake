/** Finds in what is on the page already; what stays glides to its new place. */
export function searchCards(field) {
  const cards = [...document.querySelectorAll('.cards li')]
  const none = document.querySelector('.none')
  const isStill = matchMedia('(prefers-reduced-motion: reduce)').matches
  cards.forEach((card, position) => (card.style.viewTransitionName = `card-${position}`))

  function show() {
    const wanted = field.value.trim().toLowerCase()
    for (const card of cards) card.hidden = !card.textContent.toLowerCase().includes(wanted)
    none.hidden = cards.some((card) => !card.hidden)
  }
  field.addEventListener('input', () => {
    if (isStill || !document.startViewTransition) show()
    else document.startViewTransition(show)
  })
}
