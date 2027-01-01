import { useEffect, useState } from 'react'

import interfaceConfiguration from '../../config/interface.json'
import { engineStore } from '../engine/engineStore'
import type { ScreenSize } from '../engine/engineTypes'
import { command } from '../engine/playback'
import { settingsStore } from '../settings/settingsStore'
import { styleOf, styleStore } from '../subtitles/subtitleStyleStore'

const PLACE = 'secondary-sub-pos'
/** mpv counts the size of letters in these parts of the height of the window. */
const PARTS_OF_HEIGHT = 720
const { lineHeight, spareShare } = interfaceConfiguration.secondSubtitles

interface Words {
  lines: number
  /** As in mpv, before `scale`. */
  size: number
  scale: number
}

/**
 * Where the second subtitles end, in hundredths from the top, so that all their lines stand clear
 * of the upper edge and of what covers it. mpv asks for the end and lets them grow upwards.
 */
export function secondPlace(words: Words, screen: ScreenSize | null, barShare: number): number {
  const { h: height = 0, mt: above = 0 } = screen ?? {}
  const covered = Math.max(0, barShare - (height > 0 ? above / height : 0))
  const line = (words.size * words.scale * lineHeight) / PARTS_OF_HEIGHT
  return Math.round((covered + spareShare + Math.max(1, words.lines) * line) * 1000) / 10
}

const heightOfBar = () =>
  parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--title-bar-height')) || 0

/** Only while nobody has given them a place in mpv.conf. */
export function useSecondPlace(isBarShown: boolean): void {
  const [isOurs, setIsOurs] = useState(false)
  const lines = engineStore.use((engine) => engine.secondLines)
  const screen = engineStore.use((engine) => engine.screenSize)
  const first = styleStore.use((store) => store.first)
  const chosen = settingsStore.use((settings) => settings.subtitleStyle)
  useEffect(() => void command('get_property', PLACE).then((place) => setIsOurs(place === 0)), [])
  const style = first && styleOf(first, chosen)
  const bar = isBarShown ? heightOfBar() / window.innerHeight : 0
  const place = style && secondPlace({ lines, ...style }, screen, bar)
  useEffect(() => {
    if (isOurs && place !== null && lines > 0) void command('set_property', PLACE, place)
  }, [isOurs, place, lines])
}
