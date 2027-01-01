import { playback } from '../engine/playback'
import { readHistory } from './historyStore'

/** How far the film got is written down while mpv ends, so the history is read again after it. */
export async function leaveFilm(): Promise<void> {
  await playback.stop()
  await readHistory()
}
