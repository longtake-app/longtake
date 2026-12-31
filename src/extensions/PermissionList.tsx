import {
  Captions,
  Command,
  Eye,
  Globe,
  Layers,
  ListVideo,
  Notebook,
  Palette,
  Play,
  ShieldAlert,
  SlidersHorizontal,
  type LucideIcon,
} from 'lucide-react'

import { useWords, type Say } from '../language/words'
import styles from './PermissionList.module.css'
import type { ExtensionManifest, Permission } from './extensionTypes'

interface Right {
  icon: LucideIcon
  text: string
  isGrave?: boolean
}

const icons: Record<Permission, LucideIcon> = {
  readPlayback: Eye,
  controlPlayback: Play,
  storage: Notebook,
  network: Globe,
  overlay: Layers,
  commands: Command,
  queue: ListVideo,
  subtitles: Captions,
  engine: SlidersHorizontal,
}

/** What an extension can do, said plainly. A script can do everything, so nothing else is said. */
export function rightsOf(manifest: ExtensionManifest, say: Say): Right[] {
  const { kind, permissions, addresses } = manifest
  if (kind === 'script') {
    return [{ icon: ShieldAlert, text: say('permission.everything'), isGrave: true }]
  }
  if (kind === 'effect') return [{ icon: Palette, text: say('permission.effect') }]
  const names = addresses.map((address) => address.replace(/^https?:\/\//, '')).join(', ')
  return permissions.map((permission) => ({
    icon: icons[permission],
    text: say(`permission.${permission}`, { addresses: names }),
  }))
}

export function PermissionList({ manifest }: { manifest: ExtensionManifest }) {
  const { say } = useWords()
  return (
    <ul className={styles.list}>
      {rightsOf(manifest, say).map(({ icon: Icon, text, isGrave }) => (
        <li key={text} data-grave={isGrave}>
          <Icon size={14} strokeWidth={2.2} />
          {text}
        </li>
      ))}
    </ul>
  )
}
