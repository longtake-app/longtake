import { setupStore } from './setupStore'

const nextPicture = () => new Promise<number>(requestAnimationFrame)

/** Goes from 0 to 1 with every picture that is drawn, or at once where little is to move. */
export async function during(milliseconds: number, draw: (share: number) => void): Promise<void> {
  const isStill = document.documentElement.dataset.motion === 'reduced'
  const began = performance.now()
  let share = isStill ? 1 : 0
  while (share < 1) {
    draw(share)
    const now = await nextPicture()
    share = Math.min(1, Math.max(0, (now - began) / milliseconds))
  }
  draw(1)
}

interface Following {
  /** The whole way takes at least so long: a line that is there at once tells nobody anything. */
  milliseconds: number
  target: () => number
  isOver: (shown: number) => boolean
  draw: (shown: number) => void
}

/** Follows what is really done and never goes back. */
export async function follow({ milliseconds, target, isOver, draw }: Following): Promise<void> {
  let shown = 0
  let last = performance.now()
  while (!isOver(shown)) {
    const now = await nextPicture()
    const farthest = shown + Math.max(0, now - last) / milliseconds
    last = now
    shown = Math.max(shown, Math.min(target(), farthest))
    draw(shown)
  }
}

/** Leads the line of the logo from where it is to `end`, slower towards the end. */
export function leadLine(end: number, milliseconds: number): Promise<void> {
  const begin = setupStore.read().line
  return during(milliseconds, (share) => {
    setupStore.change({ line: end + (begin - end) * (1 - share) ** 2 })
  })
}
