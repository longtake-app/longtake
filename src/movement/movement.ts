/** How things of the window come and go. Whatever does the same moves the same. */
const GLIDE = [0.32, 0.72, 0, 1] as const

/** What lies over other things: only its light comes and goes. */
export const fading = {
  initial: { opacity: 0 },
  animate: { opacity: 1, transition: { duration: 0.24, ease: 'linear' } },
  exit: { opacity: 0, transition: { duration: 0.16, ease: 'linear' } },
} as const

/** What is there at once, and only takes its leave: the controls, when the film is closed. */
export const leaving = { exit: fading.exit } as const

/** A card of a grid. Those that stay glide to where it was. */
export const cardLeaving = {
  initial: { opacity: 0, scale: 0.92 },
  animate: { opacity: 1, scale: 1 },
  exit: { opacity: 0, scale: 0.92, transition: { duration: 0.18, ease: 'linear' } },
  transition: { duration: 0.36, ease: GLIDE },
} as const

export type FoldWay = 'down' | 'across'

const sizes = { down: 'height', across: 'width' } as const
const margins = { down: 'marginTop', across: 'marginLeft' } as const

/** Opens its own place and closes it again. `gap` is what the list around it puts between two. */
export function folding(way: FoldWay, gap: number, isStill: boolean) {
  const closed = { [sizes[way]]: 0, [margins[way]]: -gap, opacity: 0, overflow: 'clip' }
  const open = { [sizes[way]]: 'auto', [margins[way]]: 0, opacity: 1 }
  const opening = { duration: isStill ? 0 : 0.32, ease: GLIDE }
  const closing = { duration: isStill ? 0 : 0.24, ease: GLIDE }
  return {
    initial: closed,
    animate: {
      ...open,
      transition: { ...opening, opacity: { duration: 0.24, ease: 'linear' as const } },
      // Rings around what has the focus may reach out again.
      transitionEnd: { overflow: 'visible' },
    },
    exit: {
      ...closed,
      transition: { ...closing, opacity: { duration: 0.14, ease: 'linear' as const } },
    },
  }
}

/** The light behind what is chosen, on its way to the next. */
export const choiceGlide = { type: 'spring', stiffness: 480, damping: 38 } as const

const TURN_PIXELS = 44

/** Pages side by side: the new one comes from the side its tab lies on. */
export const turning = {
  before: (direction: number) => ({ opacity: 0, x: direction * TURN_PIXELS }),
  here: {
    opacity: 1,
    x: 0,
    transition: { duration: 0.34, ease: GLIDE, opacity: { duration: 0.22, ease: 'linear' } },
  },
  after: (direction: number) => ({
    opacity: 0,
    x: -direction * TURN_PIXELS,
    pointerEvents: 'none' as const,
    transition: { duration: 0.2, ease: GLIDE, opacity: { duration: 0.12, ease: 'linear' } },
  }),
} as const
