import type { ExtensionManifest } from './extensionTypes'

/** Words in any language, the author and the identifier: people remember one or the other. */
export function isMeant(manifest: ExtensionManifest, text: string): boolean {
  const { name, description, author, identifier } = manifest
  const all = [...Object.values(name), ...Object.values(description), author, identifier]
  return all.join(' ').toLowerCase().includes(text.trim().toLowerCase())
}
