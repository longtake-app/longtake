import type { PretendedEngine } from './pretendedEngine'

type Values = Record<string, unknown>

const STEP_SECONDS = 1

/** A television that plays: its clock goes on, stops and jumps as it is told. */
export function pretendedCast({ listeners }: PretendedEngine) {
  let position = 0
  let isPaused = false
  let timer: ReturnType<typeof setInterval> | undefined

  const tell = () => listeners.get('cast-news')?.({ isPaused, isWaiting: false, position })
  const change = (work: () => void) => {
    work()
    tell()
  }
  return {
    cast_begin: ({ wish }: Values) =>
      change(() => {
        ;({ position } = wish as { position: number })
        isPaused = false
        clearInterval(timer)
        timer = setInterval(() => {
          if (!isPaused) change(() => (position += STEP_SECONDS))
        }, STEP_SECONDS * 1000)
      }),
    cast_pause: () => change(() => (isPaused = true)),
    cast_play: () => change(() => (isPaused = false)),
    cast_seek: ({ seconds }: Values) => change(() => (position = Number(seconds))),
    cast_stop: () => clearInterval(timer),
  }
}
