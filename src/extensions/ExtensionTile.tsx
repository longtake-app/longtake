import { createElement } from 'react'

import { extensionIcon } from './extensionIcons'
import styles from './ExtensionTile.module.css'
import type { ExtensionManifest } from './extensionTypes'

interface ExtensionTileProperties {
  manifest: ExtensionManifest
  isLit?: boolean
}

/** The picture an extension is known by. Its colour says which kind it is. */
export function ExtensionTile({ manifest, isLit = true }: ExtensionTileProperties) {
  return (
    <span className={styles.tile} data-kind={manifest.kind} data-lit={isLit}>
      {createElement(extensionIcon(manifest.icon), { size: 22, strokeWidth: 1.9 })}
    </span>
  )
}
