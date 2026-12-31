import { shell } from '../bridge/shell'
import { engineStore } from '../engine/engineStore'
import { playback } from '../engine/playback'
import { plainTitle } from '../text/fileNames'
import type { Extension } from './extensionTypes'
import { askPage } from './livingPages'

export interface FoundSubtitles {
  identifier: string
  title: string
  language: string | null
  detail: string | null
}

const MOST = 60
const text = (value: unknown) => (typeof value === 'string' && value ? value.slice(0, 200) : null)

/** An extension can send anything, so only what is understood is kept. */
export function readFound(answer: unknown): FoundSubtitles[] {
  if (!Array.isArray(answer)) return []
  return answer.slice(0, MOST).flatMap((each: Record<string, unknown> | null) => {
    const [identifier, title] = [text(each?.identifier), text(each?.title)]
    if (!identifier || !title) return []
    return [{ identifier, title, language: text(each?.language), detail: text(each?.detail) }]
  })
}

export const isSubtitleSource = ({ isEnabled, permissions, overlay }: Extension) =>
  isEnabled && permissions.includes('subtitles') && Boolean(overlay)

export async function searchSubtitles(source: Extension, language: string) {
  const { title, duration } = engineStore.read()
  const film = { title: plainTitle(title), duration, language }
  return readFound(await askPage(source, 'searchSubtitles', film))
}

/** The words go into a file of the program's own, which mpv then opens like any other. */
export async function takeSubtitles(source: Extension, found: FoundSubtitles): Promise<void> {
  const answer = (await askPage(source, 'fetchSubtitles', { identifier: found.identifier })) as {
    content?: unknown
    kind?: unknown
  } | null
  const file = await shell().invoke<string>('subtitles_keep', {
    content: String(answer?.content ?? ''),
    kind: String(answer?.kind ?? ''),
  })
  await playback.addSubtitles(file)
}
