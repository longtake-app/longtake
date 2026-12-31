import { useLayoutEffect, useRef, type RefObject } from 'react'

const GLIDE = { duration: 260, easing: 'cubic-bezier(0.32, 0.72, 0, 1)' }

/**
 * The width of a button that shows its work. Its words change meanwhile: shorter ones leave it as
 * wide as it was, so that its neighbours stay, and for longer ones it grows instead of jumping.
 */
export function useGlidingWidth(isResting: boolean): RefObject<HTMLButtonElement | null> {
  const button = useRef<HTMLButtonElement>(null)
  const resting = useRef(0)
  const last = useRef({ width: 0, words: '' })
  useLayoutEffect(() => {
    const element = button.current
    if (!element) return
    element.style.minWidth = isResting ? '' : `${resting.current}px`
    const { offsetWidth: width, textContent: words } = element
    if (isResting) resting.current = width
    const { width: before, words: earlier } = last.current
    const isStill = document.documentElement.dataset.motion === 'reduced'
    if (before > 0 && before !== width && words !== earlier && !isStill) {
      const from = { width: `${before}px`, minWidth: `${before}px` }
      element.animate?.([from, { width: `${width}px`, minWidth: `${width}px` }], GLIDE)
    }
    last.current = { width, words }
  })
  return button
}
