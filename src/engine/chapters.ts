import chapterNames from '../../config/chapter-names.json'
import type { Chapter } from './engineTypes'

export type ChapterKind = keyof typeof chapterNames

export interface Section {
  title: string | null
  start: number
  end: number
  kind: ChapterKind | null
}

const patterns = Object.entries(chapterNames).map(([kind, names]) => ({
  kind: kind as ChapterKind,
  expressions: names.map((name) => new RegExp(name, 'i')),
}))

export function kindOf(title: string | undefined): ChapterKind | null {
  const text = title?.trim() ?? ''
  const found = patterns.find(({ expressions }) => expressions.some((each) => each.test(text)))
  return found?.kind ?? null
}

/** The chapters with their ends, and the whole film as one section when it has none. */
export function sectionsOf(chapters: Chapter[], duration: number): Section[] {
  if (duration <= 0) return []
  const starts = chapters.filter((chapter) => chapter.time < duration)
  const whole: Chapter[] = starts[0] && starts[0].time <= 0 ? starts : [{ time: 0 }, ...starts]
  return whole.map((chapter, position) => ({
    title: chapter.title?.trim() || null,
    start: Math.max(0, chapter.time),
    end: whole[position + 1]?.time ?? duration,
    kind: kindOf(chapter.title),
  }))
}

export function sectionAt(sections: Section[], seconds: number): Section | undefined {
  return sections.findLast((section) => section.start <= seconds)
}
