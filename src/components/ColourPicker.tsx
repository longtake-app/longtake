import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
} from 'react'

import interfaceConfiguration from '../../config/interface.json'
import { useWords } from '../language/words'
import { limit } from '../text/numbers'
import { colourOf, shadeOf, type Shade } from './colourShades'
import styles from './ColourPicker.module.css'
import { pointerShare } from './pointerShare'

interface ColourPickerProperties {
  colour: string
  onPick: (colour: string) => void
}

const { giveMilliseconds, step } = interfaceConfiguration.colourPicker
const HIGHEST_HUE = 359
const ARROWS: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, 1],
  ArrowDown: [0, -1],
}

/** A field of every shade of one hue, and a bar with all hues. */
export function ColourPicker({ colour, onPick }: ColourPickerProperties) {
  const { say } = useWords()
  const [shade, setShade] = useState(() => shadeOf(colour))
  const [seen, setSeen] = useState(colour)
  /** Given from here, and not come back yet. Any other colour was chosen elsewhere. */
  const [given, setGiven] = useState<string[]>([])
  if (colour !== seen) {
    const place = given.indexOf(colour)
    setSeen(colour)
    setGiven(given.slice(place + 1))
    if (place < 0) setShade(shadeOf(colour, shade.hue))
  }
  const giveLater = useGiving((next) => {
    if (next === colour) return
    setGiven((before) => [...before, next])
    onPick(next)
  })
  const { hue, saturation, brightness } = shade

  function pick(changes: Partial<Shade>) {
    const next = { ...shade, ...changes }
    setShade(next)
    giveLater(colourOf(next))
  }
  const field = pointerShare((across, down) => pick({ saturation: across, brightness: 1 - down }))
  const bar = pointerShare((across) => pick({ hue: across * HIGHEST_HUE }))

  function press(event: KeyboardEvent, move: (across: number, up: number) => void) {
    const arrow = ARROWS[event.key]
    if (!arrow) return
    event.preventDefault()
    move(arrow[0] * step, arrow[1] * step)
  }

  const colours = {
    '--hue': hue,
    '--picked': colourOf(shade),
    '--across': `${saturation * 100}%`,
    '--down': `${(1 - brightness) * 100}%`,
    '--along': `${(hue / HIGHEST_HUE) * 100}%`,
  } as CSSProperties
  const percent = (value: number) => `${Math.round(value * 100)}%`
  return (
    <div className={styles.picker} style={colours}>
      <div
        {...field}
        className={styles.field}
        role="slider"
        tabIndex={0}
        aria-label={say('colour.shade')}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(saturation * 100)}
        aria-valuetext={`${percent(saturation)}, ${percent(brightness)}`}
        onKeyDown={(event) =>
          press(event, (across, up) =>
            pick({
              saturation: limit(saturation + across, 0, 1),
              brightness: limit(brightness + up, 0, 1),
            }),
          )
        }
      >
        <span className={styles.spot} />
      </div>
      <div
        {...bar}
        className={styles.bar}
        role="slider"
        tabIndex={0}
        aria-label={say('colour.hue')}
        aria-valuemin={0}
        aria-valuemax={HIGHEST_HUE}
        aria-valuenow={Math.round(hue)}
        onKeyDown={(event) =>
          press(event, (across, up) =>
            pick({ hue: limit(hue + (across + up) * HIGHEST_HUE, 0, HIGHEST_HUE) }),
          )
        }
      >
        <span className={styles.spot} />
      </div>
    </div>
  )
}

/** While a hand moves, a colour is given now and then, and the last one always. */
function useGiving(give: (colour: string) => void): (colour: string) => void {
  const current = useRef(give)
  const waiting = useRef<string | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const giveNow = useCallback(() => {
    timer.current = undefined
    if (waiting.current !== null) current.current(waiting.current)
    waiting.current = null
  }, [])
  useEffect(() => {
    current.current = give
  }, [give])
  useEffect(
    () => () => {
      clearTimeout(timer.current)
      giveNow()
    },
    [giveNow],
  )
  return (colour) => {
    waiting.current = colour
    timer.current ??= setTimeout(giveNow, giveMilliseconds)
  }
}
