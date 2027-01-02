/** Lets somebody point at a text in the app and say whether its translation reads well. */
import { openAnswers } from './answers.mjs'
import { openCard } from './card.mjs'
import { openStage } from './stage.mjs'

const CREDIT = 'longtake-credit'
const SENTENCES = ['person', 'full', 'refused']
/** An answer that is kept at once would only flicker. */
const SHORTEST_SAVING = 700
const REFUSED = ['text', 'address', 'credit', 'placeholders', 'lines']

const page = document.querySelector('.proofread')
const { words, notes } = JSON.parse(document.getElementById('proofread-data').textContent)
const find = (selector) => page.querySelector(selector)
const rest = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds))
const bookOf = async (code) => (await fetch(`/books/${code}.json`)).json()

/** The one in the address, else the first that the browser speaks and that we have. */
function chosenLanguage() {
  const codes = [...page.querySelectorAll('[data-language]')].map(({ dataset }) => dataset.language)
  const wanted = new URL(location.href).searchParams.get('language')
  const spoken = navigator.languages.flatMap((each) => [each, each.split('-')[0]])
  return [wanted, ...spoken].find((each) => codes.includes(each)) ?? null
}

/** One of several buttons is the one that is meant. */
function choice(attribute, hear) {
  const buttons = [...page.querySelectorAll(`[data-${attribute}]`)]
  for (const button of buttons) {
    button.addEventListener('click', () => {
      for (const each of buttons) each.ariaPressed = String(each === button)
      hear(button.dataset[attribute])
    })
  }
}

async function open(language) {
  const link = find(`[data-language="${language}"]`)
  link.setAttribute('aria-current', 'true')
  find('[data-part="language"]').textContent = link.textContent.trim()
  const [english, book] = await Promise.all([bookOf('en'), bookOf(language)])
  const names = Object.keys(english)
  const room = find('.proofread-room')
  const cardPlace = find('.proofread-card')
  /** The card lies below the app there, as in `answering.css`. */
  const isNarrow = matchMedia('(max-width: 1080px)')
  let name = null

  const stage = openStage(find('iframe'), language, {
    chosen({ names: found, isCut }) {
      choose(found[0], found, isCut)
      if (isNarrow.matches) cardPlace.scrollIntoView({ behavior: 'smooth' })
    },
    absent: ({ name: wanted }) => wanted === name && card.absent(true),
    drawn: ({ name: drawn, isCut }) => {
      if (drawn !== name) return
      card.absent(false)
      card.cut(isCut)
    },
  })
  const card = openCard(
    cardPlace,
    { words, notes, english, book, language },
    {
      try: (text) => stage.try(name, text),
      send,
      walk,
      choose: (wanted, neighbours) => {
        choose(wanted, neighbours)
        stage.show(wanted)
      },
    },
  )
  const answers = await openAnswers(language, book, card.person)
  const progress = () =>
    card.progress(names.filter((each) => answers.isAnswered(each)).length, names.length)

  function choose(wanted, neighbours = [], isCut = false) {
    if (name && name !== wanted) stage.try(name, book[name])
    name = wanted
    card.message(null)
    card.open(name, neighbours, answers)
    card.cut(isCut)
  }
  function walk(way) {
    const from = names.indexOf(name)
    const order = way > 0 ? [...names.slice(from + 1), ...names.slice(0, from + 1)] : names
    const next =
      way > 0
        ? (order.find((each) => !answers.isAnswered(each)) ?? order[0])
        : names.at(Math.max(from, 0) - 1)
    choose(next)
    stage.show(next)
  }
  async function send(text, credit = localStorage.getItem(CREDIT) ?? '') {
    card.message(null)
    card.startSaving()
    const seen = rest(SHORTEST_SAVING)
    const sent = name
    try {
      await answers.send(sent, text, text === book[sent] ? '' : credit)
      await seen
      if (credit) localStorage.setItem(CREDIT, credit)
      if (sent === name) card.open(name, [], answers)
      card.message('thanks')
      stage.try(sent, book[sent])
      progress()
    } catch ({ message }) {
      await seen
      const known = REFUSED.includes(message) ? 'refused' : message
      card.message(SENTENCES.includes(known) ? known : 'failed')
    }
    card.endSaving()
  }

  card.credit.value = localStorage.getItem(CREDIT) ?? ''
  choice('point', (wish) => stage.point(wish === 'on'))
  choice('scene', stage.open)
  progress()
  room.hidden = false
  stage.open('playing')
}

const language = chosenLanguage()
if (language) await open(language)
else find('.tongues').open = true
