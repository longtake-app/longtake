export function fileName(path: string): string {
  return path.split(/[\\/]/).at(-1) ?? path
}

export function withoutEnding(name: string): string {
  return name.replace(/\.[a-z0-9]{2,5}$/i, '')
}

export function ending(path: string): string {
  return /\.([a-z0-9]+)$/i.exec(path)?.[1]?.toLowerCase() ?? ''
}
