/** Finds in what is on the page already, by words and by kind; what stays glides to its place. */
export function searchCards(field) {
  const cards = [...document.querySelectorAll('.cards > li')]
  const kinds = [...document.querySelectorAll('.kinds button')]
  const none = document.querySelector('.none')
  const isStill = matchMedia('(prefers-reduced-motion: reduce)').matches
  let kind = ''
  cards.forEach((card, position) => (card.style.viewTransitionName = `card-${position}`))

  function show() {
    const wanted = field.value.trim().toLowerCase()
    for (const card of cards) {
      const isOfKind = kind === '' || card.dataset.kind === kind
      card.hidden = !isOfKind || !card.textContent.toLowerCase().includes(wanted)
    }
    for (const button of kinds) button.setAttribute('aria-checked', button.value === kind)
    none.hidden = cards.some((card) => !card.hidden)
  }

  let changes = 0

  /** Only the rows move: the page around them is not a new one. */
  async function change() {
    if (isStill || !document.startViewTransition) return show()
    const root = document.documentElement
    changes += 1
    root.classList.add('changes-list')
    await document.startViewTransition(show).finished
    changes -= 1
    if (changes === 0) root.classList.remove('changes-list')
  }

  field.addEventListener('input', change)
  for (const button of kinds) {
    button.addEventListener('click', () => {
      kind = button.value
      change()
    })
  }
}
