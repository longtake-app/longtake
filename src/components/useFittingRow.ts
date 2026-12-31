import { useLayoutEffect, useState, type RefObject } from 'react'

export type RowShape = 'equal' | 'own' | 'stacked'

/**
 * Words are longer in some languages than in others. Options stand side by side and are equally
 * wide; where the longest does not fit in that, each is as wide as it needs; and where even that is
 * too much they stand below each other. Nothing is cut off or pushed against an edge.
 */
export function useFittingRow(row: RefObject<HTMLElement | null>, texts: string): RowShape {
  const [shape, setShape] = useState<RowShape>('equal')
  useLayoutEffect(() => {
    const element = row.current
    if (!element) return
    const fit = () => {
      const style = getComputedStyle(element)
      const options = [...element.children].map((option) => {
        const { paddingLeft, paddingRight } = getComputedStyle(option)
        const words = option.lastElementChild as HTMLElement
        return words.offsetWidth + Number.parseFloat(paddingLeft) + Number.parseFloat(paddingRight)
      })
      const between = Number.parseFloat(style.columnGap) * (options.length - 1)
      const around = Number.parseFloat(style.paddingLeft) + Number.parseFloat(style.paddingRight)
      const room = element.clientWidth - between - around
      const needed = options.reduce((sum, width) => sum + width, 0)
      if (Math.max(...options) * options.length <= room) setShape('equal')
      else setShape(needed <= room ? 'own' : 'stacked')
    }
    fit()
    const observer = new ResizeObserver(fit)
    observer.observe(element)
    // The words are as wide as their letters, and those may come later.
    void document.fonts?.ready.then(fit)
    return () => observer.disconnect()
  }, [row, texts])
  return shape
}
