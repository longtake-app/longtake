import { createElement, useState } from 'react'

import { extensionIcon } from './extensionIcons'
import { listedAs, sourceStore } from './extensionSources'
import styles from './ExtensionTile.module.css'
import type { ExtensionManifest } from './extensionTypes'

interface ExtensionTileProperties {
  manifest: ExtensionManifest
  isLit?: boolean
}

/**
 * The picture an extension is known by: its own from the store, or one of ours, whose colour says
 * which kind it is.
 */
export function ExtensionTile({ manifest, isLit = true }: ExtensionTileProperties) {
  const own = sourceStore.use(
    ({ catalogue }) => listedAs(catalogue, manifest.identifier)?.icon ?? null,
  )
  const [broken, setBroken] = useState<string | null>(null)
  return (
    <span className={styles.tile} data-kind={manifest.kind} data-lit={isLit}>
      {own && own !== broken ? (
        <img src={own} alt="" onError={() => setBroken(own)} />
      ) : (
        createElement(extensionIcon(manifest.icon), { size: 22, strokeWidth: 1.9 })
      )}
    </span>
  )
}
