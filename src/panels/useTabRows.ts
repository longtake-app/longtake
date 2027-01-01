import { useLayoutEffect, useState, type RefObject } from 'react'

import { panelTabWidth } from '../../config/interface.json'

/** Between a name and the edges of its tab, as in PanelTabs.module.css. */
const NAME_EDGES = 14

export type TabRows = 'one' | 'two'

/**
 * One row as long as every name fits into it. In many languages they do not: then two rows, in
 * which each has twice the room, instead of names that are cut off.
 */
export function useTabRows(place: RefObject<HTMLElement | null>, names: string): TabRows {
  const [rows, setRows] = useState<TabRows>('one')
  useLayoutEffect(() => {
    const element = place.current
    if (!element) return
    const fit = () => {
      const needed = [...element.querySelectorAll('button > span')]
        .map((name) => Math.max(name.scrollWidth + NAME_EDGES, panelTabWidth))
        .reduce((sum, width) => sum + width, 0)
      setRows(needed <= element.clientWidth ? 'one' : 'two')
    }
    fit()
    // The names are as wide as their letters, and those may come later.
    void document.fonts?.ready.then(fit)
  }, [place, names])
  return rows
}
