import facts from '../../config/track-purposes.json'
import type { Track } from './engineTypes'

export type TrackPurpose = 'commentary' | 'hearing' | 'signs'
export type SubtitleForm = 'text' | 'styled' | 'picture'

/** Whole words only: "song" is not in "Songkran", and "ai" not in "Thai". */
function holds(title: string, words: string[]): boolean {
  const parts = title.toLowerCase().split(/[^\p{L}\p{M}\p{N}&-]+/u)
  return words.some((word) => {
    const isLatin = /^[\w&-]+$/.test(word)
    return isLatin ? parts.includes(word) : title.toLowerCase().includes(word)
  })
}

/** What a track is there for. Nothing for the usual one, which needs no explaining. */
export function purposeOf(track: Track): TrackPurpose | null {
  if (track['hearing-impaired']) return 'hearing'
  const title = track.title ?? ''
  const found = facts.purposes.find(({ words }) => holds(title, words))
  // "Signs and dialogue" is everything, and so is what says that it is full.
  const isWhole = holds(title, facts.wholeWords)
  if (found?.name === 'signs' && isWhole) return null
  if (found) return found.name as TrackPurpose
  return track.forced ? 'signs' : null
}

export function isMachineMade({ title }: Track): boolean {
  return holds(title ?? '', facts.machineWords)
}

/** Text takes every style, styled lines bring their own, and pictures stay as they are. */
export function formOf({ codec }: Track): SubtitleForm | null {
  const forms = Object.entries(facts.forms) as [SubtitleForm, string[]][]
  return forms.find(([, codecs]) => codecs.includes(codec ?? ''))?.[0] ?? null
}

/**
 * The country whose flag stands for the language: the one the file names, as in "pt-BR", else the
 * one where most of its speakers read it. Null when nobody could say.
 */
export function regionOf(code: string | undefined): string | null {
  if (!code || ['und', 'mul', 'zxx', 'mis'].includes(code)) return null
  try {
    return new Intl.Locale(code.replaceAll('_', '-')).maximize().region ?? null
  } catch {
    return null
  }
}
