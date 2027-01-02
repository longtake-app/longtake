/** The card beside the app: one text, what it says now, and what could be said instead. */
import { showSaving } from './saving.mjs'
import { filled, problemOf } from './wording.mjs'

export function openCard(card, { words, notes, english, book, language }, hear) {
  const part = (name) => card.querySelector(`[data-part="${name}"]`)
  const say = (name, values) => filled(words[name], values)
  for (const each of ['now', 'yours']) part(each).lang = language
  let name = null
  let pressed = null
  let endSaving = null

  const isBusy = () => card.hasAttribute('data-busy')
  function send(button, ...answer) {
    if (isBusy()) return
    pressed = button
    hear.send(...answer)
  }
  const show = (each, isShown) => (part(each).hidden = !isShown)
  const write = (each, text) => {
    part(each).textContent = text
    show(each, text !== '')
  }
  function suggest(isOpen) {
    show('form', isOpen)
    show('ask', !isOpen)
    show('problem', false)
    if (isOpen) part('yours').focus()
  }
  function button(text, press) {
    const made = document.createElement('button')
    Object.assign(made, { type: 'button', textContent: text, onclick: press })
    return made
  }
  function suggestion({ text, count }, mine) {
    const row = document.createElement('li')
    const words = document.createElement('span')
    Object.assign(words, {
      lang: language,
      textContent: text,
      onpointerenter: () => hear.try(text),
    })
    words.onpointerleave = () => hear.try(book[name])
    const how = document.createElement('small')
    how.textContent = say('agreed', { count })
    const agree = button(say('agree'), () => send(agree, text))
    agree.disabled = text === mine
    row.append(words, how, agree)
    return row
  }
  const problem = () => {
    const found = problemOf(english[name], part('yours').value.trim())
    write('problem', found ? say(...found) : '')
    return found
  }

  card.addEventListener('click', ({ target }) => {
    const button = target.closest('[data-do]')
    if (!button || isBusy()) return
    const wish = button.dataset.do
    if (wish === 'right') send(button, book[name])
    if (wish === 'wrong') suggest(true)
    if (wish === 'cancel') {
      suggest(false)
      hear.try(book[name])
    }
    if (wish === 'previous' || wish === 'next') hear.walk(wish === 'next' ? 1 : -1)
  })
  part('yours').addEventListener('input', () => {
    hear.try(part('yours').value.trim() || book[name])
    if (!part('problem').hidden) problem()
  })
  part('form').addEventListener('submit', (event) => {
    event.preventDefault()
    if (problem()) return
    send(event.submitter, part('yours').value.trim(), part('credit').value.trim())
  })

  return {
    person: part('person'),
    credit: part('credit'),
    cut: (isCut) => show('cut', isCut),
    absent: (isAbsent) => show('absent', isAbsent),
    message: (sentence) => write('message', sentence ? say(sentence) : ''),
    progress(count, total) {
      part('progress').textContent = say('progress', { count, total })
      part('bar').style.scale = `${count / total} 1`
    },
    startSaving() {
      card.toggleAttribute('data-busy', true)
      endSaving = showSaving(pressed, say('saving'))
    },
    endSaving() {
      card.toggleAttribute('data-busy', false)
      endSaving()
    },
    open(wanted, neighbours, answers) {
      name = wanted
      show('empty', false)
      show('text', true)
      suggest(false)
      show('absent', false)
      write('name', name)
      write('original', english[name])
      write('note', notes[name] ?? '')
      write('now', book[name])
      const count = answers.agreeing(name)
      write('rightCount', count > 0 ? say('rightCount', { count }) : '')
      part('yours').value = book[name]
      card.querySelector('[data-do="right"]').disabled = answers.mine(name) === book[name]
      const list = answers.suggestions(name)
      part('suggestions').replaceChildren(
        ...list.map((each) => suggestion(each, answers.mine(name))),
      )
      show('others', list.length > 0)
      const others = neighbours.filter((each) => each !== name)
      part('neighbours').replaceChildren(
        ...others.map((each) => button(book[each], () => hear.choose(each, neighbours))),
      )
      show('also', others.length > 0)
    },
  }
}
