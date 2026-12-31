import { useContext, useLayoutEffect, useRef, type ReactNode } from 'react'

import { Turn } from '../movement/Turn'
import { PanelMemory } from './panelMemory'
import styles from './PanelPage.module.css'

interface PanelPageProperties {
  /** No two pages share one: each remembers how far it was read. */
  name: string
  children: ReactNode
}

/** A page of the panel that scrolls by itself. */
export function PanelPage({ name, children }: PanelPageProperties) {
  const memory = useContext(PanelMemory)
  const page = useRef<HTMLDivElement>(null)
  const place = `scroll ${name}`
  useLayoutEffect(() => {
    if (page.current) page.current.scrollTop = Number(memory?.get(place) ?? 0)
  }, [memory, place])
  return (
    <div
      ref={page}
      className={styles.page}
      onScroll={({ currentTarget }) => memory?.set(place, currentTarget.scrollTop)}
    >
      {children}
    </div>
  )
}

interface PanelViewsProperties<View extends string> {
  name: string
  view: View
  views: readonly View[]
  /** Stays above them all while they scroll. */
  top?: ReactNode
  children: ReactNode
}

/** A panel of several pages, one of them shown. */
export function PanelViews<View extends string>(properties: PanelViewsProperties<View>) {
  const { name, view, views, top, children } = properties
  return (
    <>
      {top && <div className={styles.top}>{top}</div>}
      <Turn page={view} pages={views}>
        <PanelPage name={`${name} ${view}`}>{children}</PanelPage>
      </Turn>
    </>
  )
}
