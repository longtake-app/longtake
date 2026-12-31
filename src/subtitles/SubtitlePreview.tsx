import type { CSSProperties } from 'react'

import { FilmCover } from '../components/FilmCover'
import { useMomentPicture } from '../controls/useMomentPicture'
import { engineStore } from '../engine/engineStore'
import { useWords } from '../language/words'
import type { SubtitleStyle } from './subtitleStyle'
import styles from './SubtitlePreview.module.css'

/** From the lower edge of the film to the last line, as in mpv. */
const EDGE_LINES = 22
/**
 * Of the 720 lines that mpv counts by: the lower part of the film, drawn larger than it would be,
 * so that the edges can be judged.
 */
const SHOWN_LINES = 330
const OUTLINE_SIDES = 2
/** libass counts the whole height of the letters, and a page only their body. */
const LETTER_SHARE = 0.78

/** What the style makes of two lines, on the picture that is on the screen now. */
export function SubtitlePreview({ style }: { style: SubtitleStyle }) {
  const { say } = useWords()
  const file = engineStore.use((engine) => engine.file)
  const moment = engineStore.use((engine) => Math.floor(engine.position / 10) * 10)
  const picture = useMomentPicture(moment, file)
  return (
    <div className={styles.film} aria-hidden="true">
      {picture ? <img src={picture} alt="" /> : <FilmCover />}
      <p style={lineStyle(style)}>
        <span>{say('style.sample')}</span>
      </p>
    </div>
  )
}

/** One line of the film is this much of the preview, whatever its size. */
const lines = (count: number) => `calc(100cqh * ${count / SHOWN_LINES})`

function lineStyle(style: SubtitleStyle): CSSProperties {
  const shadow = lines(style.shadow)
  return {
    '--outline': lines(style.outlineSize * OUTLINE_SIDES),
    '--outline-colour': style.outlineColour,
    '--back': `rgb(0 0 0 / ${style.backOpacity})`,
    bottom: lines(EDGE_LINES),
    color: style.colour,
    fontFamily: `'${style.font.replaceAll("'", '')}', sans-serif`,
    fontSize: lines(style.size * style.scale * LETTER_SHARE),
    fontWeight: style.isBold ? 700 : 400,
    textShadow: style.shadow > 0 ? `${shadow} ${shadow} 0 rgb(0 0 0 / 0.56)` : 'none',
  } as CSSProperties
}
