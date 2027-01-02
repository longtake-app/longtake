/**
 * The demonstration with `?pointing`: each text says by itself which one it is, so that somebody
 * can point at it and the page around (`website/script/proofread`) can ask whether it reads well.
 */
import { dressWords, tryWord, wordNames, type WordName } from '../src/language/words'
import { hideName, namesHidden, withoutNames } from './hiddenNames'
import { createFrameOf } from './pointingFrame'

const SPOKEN = ['aria-label', 'data-tip', 'data-tip-detail', 'placeholder', 'title']
const SWALLOWED = ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'click', 'dblclick'] as const
/** A finger that is lifted leaves the window, and the controls would go with it. */
const LEAVES = ['pointerout', 'pointerleave', 'mouseout', 'mouseleave'] as const
const SETTLES = 250

interface Found {
  name: string
  element: Element
  /** How far from the point, 0 where the point lies on it. */
  away: number
}

const tell = (message: object) => window.parent.postMessage(message, window.location.origin)
const isShown = (element: Element) => element.checkVisibility({ opacityProperty: true })

/** Every text in and on an element, the nearest to the point first. */
function textsIn(root: Element, x = 0, y = 0): Found[] {
  const found: Found[] = []
  const add = (text: string, element: Element, box: DOMRect) => {
    const across = Math.max(box.left - x, 0, x - box.right)
    const down = Math.max(box.top - y, 0, y - box.bottom)
    const away = Math.hypot(across, down)
    for (const name of namesHidden(text, wordNames)) found.push({ name, element, away })
  }
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  while (walker.nextNode()) {
    const node = walker.currentNode
    if (!node.parentElement || !isShown(node.parentElement)) continue
    const range = document.createRange()
    range.selectNodeContents(node)
    add(node.textContent ?? '', node.parentElement, range.getBoundingClientRect())
  }
  for (const element of [root, ...root.querySelectorAll('*')]) {
    const spoken = SPOKEN.map((each) => element.getAttribute(each) ?? '').join('')
    if (spoken && isShown(element)) add(spoken, element, element.getBoundingClientRect())
  }
  return found.sort((one, other) => one.away - other.away)
}

function textsAt(event: MouseEvent): Found[] {
  for (let each = event.target as Element | null; each; each = each.parentElement) {
    const found = textsIn(each, event.clientX, event.clientY)
    if (found.length > 0) return found
  }
  return []
}

const isCut = ({ scrollWidth, clientWidth }: Element) =>
  clientWidth > 0 && scrollWidth > clientWidth

export function offerPointing(): void {
  dressWords((name, text) => text + hideName(wordNames.indexOf(name)))
  const frame = createFrameOf()
  let isPointing = true
  let chosen: string | null = null
  let held: Element | null = null
  const hold = (element: Element | null) => {
    held = element
    frame.hold(element)
  }

  const choose = ({ name, element }: Found, others: Found[] = []) => {
    chosen = name
    hold(element)
    const names = [...new Set([name, ...others.map((other) => other.name)])]
    tell({ kind: 'chosen', names, isCut: isCut(element) })
  }
  const lookAgain = () => {
    if (!chosen) return
    // The same words may stand in several places, so the one that was pointed at is kept.
    const isThere = held?.isConnected && isShown(held)
    if (!isThere) hold(textsIn(document.body).find(({ name }) => name === chosen)?.element ?? null)
    if (held) tell({ kind: 'drawn', name: chosen, isCut: isCut(held) })
  }

  for (const kind of SWALLOWED) {
    const swallow = (event: MouseEvent) => {
      if (!isPointing) return
      event.preventDefault()
      event.stopImmediatePropagation()
      if (kind !== 'click') return
      const [first, ...others] = textsAt(event)
      if (first) choose(first, others.filter(({ away }) => away === 0).slice(0, 3))
    }
    window.addEventListener(kind, swallow, { capture: true })
  }
  for (const kind of LEAVES) {
    const stay = (event: MouseEvent) => {
      if (isPointing && !event.relatedTarget) event.stopImmediatePropagation()
    }
    window.addEventListener(kind, stay, { capture: true })
  }
  window.addEventListener('pointermove', (event) => {
    frame.point(isPointing ? (textsAt(event)[0]?.element ?? null) : null)
  })

  window.addEventListener('message', ({ data, origin, source }) => {
    if (origin !== window.location.origin || source !== window.parent) return
    if (data.kind === 'pointing') isPointing = data.isOn
    if (data.kind === 'try') tryWord(data.language, data.name as WordName, data.text)
    if (data.kind === 'show') {
      const found = textsIn(document.body).find(({ name }) => name === data.name)
      chosen = data.name
      found?.element.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
      hold(found?.element ?? null)
      if (!found) tell({ kind: 'absent', name: chosen })
    }
  })
  let settling = 0
  const look = () => {
    window.clearTimeout(settling)
    settling = window.setTimeout(lookAgain, SETTLES)
  }
  const watched = { childList: true, subtree: true, characterData: true }
  new MutationObserver(look).observe(document.body, watched)
  look()
}

/** What is copied from here should not carry the names along. */
document.addEventListener('copy', (event) => {
  const text = withoutNames(window.getSelection()?.toString() ?? '')
  event.clipboardData?.setData('text/plain', text)
  event.preventDefault()
})
