import { useEffect, useLayoutEffect, useRef, useState } from 'react'

import interfaceConfiguration from '../../config/interface.json'
import shortcuts from '../../config/shortcuts.json'
import { shownKeys } from '../keyboard/keyNames'
import { limit } from '../text/numbers'
import type { TipSide } from './describe'
import styles from './Tooltip.module.css'

const { restMilliseconds, warmMilliseconds, distance, edge } = interfaceConfiguration.tooltip
const DESCRIBED = '[data-tip]'

interface Tip {
  element: HTMLElement
  text: string
  detail: string | null
  keys: string[]
  side: TipSide
}

function tipOf(target: EventTarget | null): Tip | null {
  const element = target instanceof Element ? target.closest<HTMLElement>(DESCRIBED) : null
  const { tip, tipDetail, tipAction, tipSide, tipWhen } = element?.dataset ?? {}
  if (!element || !tip) return null
  if (tipWhen === 'cut' && element.scrollWidth <= element.clientWidth) return null
  const keys = shortcuts.find((shortcut) => shortcut.action === tipAction)?.keys[0]
  return {
    element,
    text: tip,
    detail: tipDetail ?? null,
    keys: keys ? shownKeys(keys) : [],
    side: (tipSide as TipSide | undefined) ?? 'above',
  }
}

/** Beside its element, and always whole inside the window. */
function placeOf(tip: Tip, bubble: HTMLElement) {
  const anchor = tip.element.getBoundingClientRect()
  const { offsetWidth: width, offsetHeight: height } = bubble
  const middle = anchor.left + anchor.width / 2 - width / 2
  const isLeft = tip.side === 'left' && anchor.left - width - distance > edge
  const above = anchor.top - height - distance
  const below = anchor.bottom + distance
  const isBelow = tip.side === 'below' ? below + height < window.innerHeight - edge : above < edge
  const left = isLeft ? anchor.left - width - distance : middle
  const top = isLeft ? anchor.top + anchor.height / 2 - height / 2 : isBelow ? below : above
  return {
    left: Math.round(limit(left, edge, Math.max(edge, window.innerWidth - width - edge))),
    top: Math.round(limit(top, edge, Math.max(edge, window.innerHeight - height - edge))),
  }
}

/**
 * The one place where explanations are drawn, above everything. A pointer that only passes by
 * lights nothing up; once one is shown, its neighbours answer at once.
 */
export function TooltipLayer() {
  const tip = useTip()
  const bubble = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const { current } = bubble
    // Above the page and its dialogs alike. Only what is shown has a size to be placed by.
    if (!tip) return current?.hidePopover?.()
    if (!current) return
    current.showPopover?.()
    const { left, top } = placeOf(tip, current)
    current.style.translate = `${left}px ${top}px`
  }, [tip])
  return (
    <div ref={bubble} popover="manual" className={styles.bubble} aria-hidden="true">
      {tip && (
        <>
          <span>
            {tip.text}
            {tip.keys.map((key) => (
              <kbd key={key}>{key}</kbd>
            ))}
          </span>
          {tip.detail && <small>{tip.detail}</small>}
        </>
      )}
    </div>
  )
}

function useTip(): Tip | null {
  const [tip, setTip] = useState<Tip | null>(null)
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined
    let current: HTMLElement | null = null
    let shownUntil = -Infinity
    /** Whoever pressed it knows what it is; it is explained again after the pointer left it. */
    let pressed: HTMLElement | null = null

    function show(next: Tip | null) {
      if (next?.element === current) return
      clearTimeout(timer)
      if (current) shownUntil = performance.now()
      current = next?.element ?? null
      if (!next) return setTip(null)
      const isWarm = performance.now() - shownUntil < warmMilliseconds
      if (!isWarm) setTip(null)
      timer = setTimeout(() => setTip(next), isWarm ? 0 : restMilliseconds)
    }

    const point = ({ target }: Event) => {
      const next = tipOf(target)
      if (next?.element !== pressed) pressed = null
      show(pressed ? null : next)
    }
    const focus = ({ target }: Event) => {
      const isByKey = target instanceof Element && target.matches(':focus-visible')
      show(isByKey ? tipOf(target) : null)
    }
    const hide = () => show(null)
    const press = ({ target }: Event) => {
      pressed = tipOf(target)?.element ?? null
      hide()
    }
    document.addEventListener('pointerover', point)
    document.addEventListener('focusin', focus)
    document.addEventListener('pointerdown', press)
    document.addEventListener('scroll', hide, true)
    window.addEventListener('resize', hide)
    document.documentElement.addEventListener('pointerleave', hide)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('pointerover', point)
      document.removeEventListener('focusin', focus)
      document.removeEventListener('pointerdown', press)
      document.removeEventListener('scroll', hide, true)
      window.removeEventListener('resize', hide)
      document.documentElement.removeEventListener('pointerleave', hide)
    }
  }, [])
  return tip
}
