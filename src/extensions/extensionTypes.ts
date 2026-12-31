export type ExtensionKind = 'panel' | 'effect' | 'script'
export type Permission = 'readPlayback' | 'controlPlayback' | 'storage' | 'network'
export type ExtensionSource = 'shipped' | 'installed' | 'personal'

export interface ExtensionManifest {
  identifier: string
  version: string
  kind: ExtensionKind
  name: Record<string, string>
  description: Record<string, string>
  author: string
  icon: string
  website: string | null
  permissions: Permission[]
  addresses: string[]
  files: string[]
}

export interface Extension extends ExtensionManifest {
  source: ExtensionSource
  isEnabled: boolean
  updatesItself: boolean
  folder: string
  /** Where it was fetched, when it was: only then can a newer one be found. */
  origin: { from: 'catalogue' | 'github' } | null
}
