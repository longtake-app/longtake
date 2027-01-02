import { folderOf } from './fileNames'

/** As Windows compares ways: either stroke, and small letters as large ones. */
const plain = (path: string) => path.replaceAll('/', '\\').toLowerCase()

export function liesIn(file: string, folder: string): boolean {
  const whole = plain(folder)
  return plain(file).startsWith(whole.endsWith('\\') ? whole : `${whole}\\`)
}

export const withFolder = (folders: string[], folder: string): string[] =>
  folders.some((each) => plain(each) === plain(folder)) ? folders : [...folders, folder]

/** Null for a film from the web, which lies in no folder. */
export const folderOfFilm = (file: string | null) =>
  file && !file.includes('://') ? folderOf(file) : null
