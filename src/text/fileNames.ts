export function fileName(path: string): string {
  return path.split(/[\\/]/).at(-1) ?? path
}

export function folderOf(path: string): string {
  return path.slice(0, Math.max(path.lastIndexOf('\\'), path.lastIndexOf('/')))
}

export function withoutEnding(name: string): string {
  return name.replace(/\.[a-z0-9]{2,5}$/i, '')
}

export function ending(path: string): string {
  return /\.([a-z0-9]+)$/i.exec(path)?.[1]?.toLowerCase() ?? ''
}

/** What releases write around a name: the group, the source, a checksum. A year stays. */
const RELEASE_NOTES = /\s*\[[^\]]*\]|\s*\((?!(?:19|20)\d\d\))[^)]*\)/g

/** "[Group] Show - 01 (BD 1080p) [ABCD1234].mkv" as "Show - 01". */
export function plainTitle(name: string): string {
  const whole = withoutEnding(name)
  const plain = whole.replace(RELEASE_NOTES, '').replaceAll('_', ' ').trim()
  return plain || whole
}
