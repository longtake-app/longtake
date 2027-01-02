import type { ChapterKind } from '../engine/chapters'
import type { WordName } from '../language/words'

/** What the button says for each part that can be skipped, here and on a phone. */
export const skipLabels: Record<ChapterKind, WordName> = {
  introduction: 'control.skipIntroduction',
  ending: 'control.skipEnding',
  recap: 'control.skipRecap',
  preview: 'control.skipPreview',
}
