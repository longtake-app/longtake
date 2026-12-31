/**
 * The line of the first page: it goes round every section on another side, bends without being
 * lifted, and is drawn as far as the visitor has read.
 */
function drawTake(take) {
  const path = take.querySelector('path')
  const home = take.parentElement

  function measure() {
    const width = document.documentElement.clientWidth
    const inset = Math.max(8, (width - 1240) / 4)
    const [left, right] = [inset, width - inset]
    const top = home.getBoundingClientRect().top
    const between = [...home.querySelectorAll(':scope > section')].map((section) => {
      const { bottom } = section.getBoundingClientRect()
      return bottom - top + 70
    })
    const bend = Math.min(48, inset * 1.4 + 14)
    let isRight = true
    // It comes from above the page.
    let line = `M${right} ${-top - scrollY - 20}`
    for (const height of between.slice(0, -1)) {
      const [from, to] = isRight ? [right, left] : [left, right]
      const turn = isRight ? -bend : bend
      line += `V${height - bend}Q${from} ${height} ${from + turn} ${height}`
      line += `H${to - turn}Q${to} ${height} ${to} ${height + bend}`
      isRight = !isRight
    }
    // The last section has the colour of the line, which ends by running into it.
    const last = home.querySelector(':scope > section:last-of-type').getBoundingClientRect()
    const [side, inward] = isRight ? [right, last.right - 20] : [left, last.left + 20]
    const middle = last.top - top + last.height / 2
    const turn = isRight ? -bend : bend
    line += `V${middle - bend}Q${side} ${middle} ${side + turn} ${middle}H${inward}`
    path.setAttribute('d', line)
    follow()
  }

  function follow() {
    const { top, height } = home.getBoundingClientRect()
    const read = (innerHeight * 0.72 - top) / height
    path.style.setProperty('--drawn', Math.min(1, Math.max(0.02, read)).toFixed(4))
  }

  addEventListener('scroll', follow, { passive: true })
  new ResizeObserver(measure).observe(home)
}

/** Finds in what is on the page already: nothing has to be fetched for it. */
function searchCards(field) {
  const cards = [...document.querySelectorAll('.cards li')]
  const none = document.querySelector('.none')
  field.addEventListener('input', () => {
    const wanted = field.value.trim().toLowerCase()
    for (const card of cards) card.hidden = !card.textContent.toLowerCase().includes(wanted)
    none.hidden = cards.some((card) => !card.hidden)
  })
}

const take = document.querySelector('.take')
if (take) drawTake(take)
const field = document.querySelector('.search')
if (field) searchCards(field)
