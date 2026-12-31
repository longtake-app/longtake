import {
  Captions,
  Command,
  Clipboard,
  Eye,
  FilePen,
  Globe,
  Layers,
  ListVideo,
  Notebook,
  Palette,
  Play,
  ShieldAlert,
  SlidersHorizontal,
  Terminal,
  type LucideIcon,
} from 'lucide-react'

import { useWords, type Say } from '../language/words'
import { listedAs, sourceStore, type Reach } from './extensionSources'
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

const reachIcons: Record<Reach, LucideIcon> = {
  files: FilePen,
  network: Globe,
  programs: Terminal,
  surroundings: Clipboard,
}

/** What an extension can do, said plainly. A script can do everything; some were seen to do it. */
export function rightsOf(manifest: ExtensionManifest, say: Say, reaches: Reach[] = []): Right[] {
  const { kind, permissions, addresses } = manifest
  if (kind === 'script') {
    const seen = reaches.filter((reach) => reach in reachIcons)
    return [
      { icon: ShieldAlert, text: say('permission.everything'), isGrave: true },
      ...seen.map((reach) => ({ icon: reachIcons[reach], text: say(`reach.${reach}`) })),
    ]
  }
  if (kind === 'effect') return [{ icon: Palette, text: say('permission.effect') }]
  const names = addresses.map((address) => address.replace(/^https?:\/\//, '')).join(', ')
  return permissions.map((permission) => ({
    icon: icons[permission],
    text: say(`permission.${permission}`, { addresses: names }),
  }))
}

const NONE: Reach[] = []

export function PermissionList({ manifest }: { manifest: ExtensionManifest }) {
  const { say } = useWords()
  const reaches = sourceStore.use(
    ({ catalogue }) => listedAs(catalogue, manifest.identifier)?.reaches ?? NONE,
  )
  return (
    <ul className={styles.list}>
      {rightsOf(manifest, say, reaches).map(({ icon: Icon, text, isGrave }) => (
        <li key={text} data-grave={isGrave}>
          <Icon size={14} strokeWidth={2.2} />
          {text}
        </li>
      ))}
    </ul>
  )
}
