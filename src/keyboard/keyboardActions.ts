import {
  Camera,
  Gauge,
  Pin,
  PinOff,
  Repeat,
  Subtitles,
  Volume1,
  Volume2,
  VolumeX,
} from 'lucide-react'

import interfaceConfiguration from '../../config/interface.json'
import { engineStore } from '../engine/engineStore'
import { playback } from '../engine/playback'
import { chosenSubtitles, describeTrack, subtitleTracks } from '../engine/tracks'
import { tell } from '../feedback/feedbackStore'
import { currentLanguage, say } from '../language/words'
import { settingsStore } from '../settings/settingsStore'
import { limit, rounded } from '../text/numbers'
import { openFilms } from '../window/openFiles'
import { wakeControls } from '../window/presence'
import { setFullscreen, setStaysOnTop, togglePanel, viewStore } from '../window/viewStore'
import { goBack } from './goBack'

const { arrowSeconds, volumeStep, speedStep, speedLimits } = interfaceConfiguration

export function changeVolume(step: number): void {
  const { volume, isMuted } = engineStore.read()
  const next = limit(Math.round(volume + step), 0, 100)
  if (isMuted) void playback.setMuted(false)
  void playback.setVolume(next)
  const icon = next > 50 ? Volume2 : Volume1
  tell(say('feedback.volume', { volume: next }), { icon, level: next / 100 })
}

function toggleMute() {
  const { volume, isMuted } = engineStore.read()
  void playback.setMuted(!isMuted)
  const volumeText = say('feedback.volume', { volume: Math.round(volume) })
  tell(isMuted ? volumeText : say('feedback.muted'), { icon: isMuted ? Volume2 : VolumeX })
}

function changeSpeed(step: number) {
  const [lowest = 0.25, highest = 4] = speedLimits
  const speed = limit(rounded(engineStore.read().speed + step), lowest, highest)
  void playback.setSpeed(speed)
  tell(say('feedback.speed', { speed }), { icon: Gauge })
}

function nextSubtitles() {
  const { tracks } = engineStore.read()
  const subtitles = subtitleTracks(tracks)
  const chosen = chosenSubtitles(tracks)
  const next = subtitles[chosen ? subtitles.indexOf(chosen) + 1 : 0]
  void playback.chooseSubtitles(next?.id ?? 'no')
  const name = next && describeTrack(next, currentLanguage(), say('tracks.track')).main
  const text = name ? say('feedback.subtitles', { name }) : say('feedback.subtitlesOff')
  tell(text, { icon: Subtitles })
}

function toggleSubtitles() {
  const areShown = !engineStore.read().showsSubtitles
  void playback.showSubtitles(areShown)
  tell(say(areShown ? 'feedback.subtitlesOn' : 'feedback.subtitlesOff'), { icon: Subtitles })
}

function toggleStaysOnTop() {
  const staysOnTop = !viewStore.read().staysOnTop
  void setStaysOnTop(staysOnTop)
  const text = say(staysOnTop ? 'feedback.onTop' : 'feedback.notOnTop')
  tell(text, { icon: staysOnTop ? Pin : PinOff })
}

/** What the next press will do is what the panel's button says; this tells what this one did. */
function markRepeat() {
  const { repeatFrom, repeatUntil } = engineStore.read()
  void playback.markRepeat()
  const isBeginning = repeatFrom === null
  const isEnd = !isBeginning && repeatUntil === null
  const done = isEnd ? 'feedback.repeatsPart' : 'feedback.repeatOff'
  tell(say(isBeginning ? 'feedback.repeatFrom' : done), { icon: Repeat })
}

function takePicture() {
  void playback.takePicture()
  tell(say('feedback.picture'), { icon: Camera })
}

/** The bar comes up with it: how far a step went is seen there best. */
function seekBy(seconds: number) {
  wakeControls()
  void playback.seekBy(seconds)
}

const skipSeconds = () => settingsStore.read().skipSeconds

/** What each action of `config/shortcuts.json` does. */
export const keyboardActions: Record<string, () => void> = {
  togglePlaying: () => void playback.togglePlaying(),
  stepBack: () => seekBy(-arrowSeconds),
  stepForward: () => seekBy(arrowSeconds),
  skipBack: () => seekBy(-skipSeconds()),
  skipForward: () => seekBy(skipSeconds()),
  previousFrame: () => void playback.previousFrame(),
  nextFrame: () => void playback.nextFrame(),
  slower: () => changeSpeed(-speedStep),
  faster: () => changeSpeed(speedStep),
  previousFilm: () => void playback.previousFilm(),
  nextFilm: () => void playback.nextFilm(),
  louder: () => changeVolume(volumeStep),
  quieter: () => changeVolume(-volumeStep),
  toggleMute,
  nextSubtitles,
  toggleSubtitles,
  toggleFullscreen: () => void setFullscreen(!viewStore.read().isFullscreen),
  toggleStaysOnTop,
  markRepeat,
  takePicture,
  togglePanel: () => togglePanel(),
  openFiles: () => void openFilms(),
  showShortcuts: () => viewStore.change({ showsShortcuts: !viewStore.read().showsShortcuts }),
  goBack,
}
