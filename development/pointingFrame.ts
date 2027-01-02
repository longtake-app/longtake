/** Draws a line around the text that is pointed at, and around the one that was chosen. */
const SPACE = 5

function createLine(kind: 'pointed' | 'held') {
  const line = document.createElement('div')
  const isHeld = kind === 'held'
  Object.assign(line.style, {
    position: 'fixed',
    zIndex: '2147483647',
    border: `2px ${isHeld ? 'solid' : 'dashed'} #8397ff`,
    borderRadius: '8px',
    boxShadow: isHeld ? '0 0 0 4px rgb(131 151 255 / 0.28)' : 'none',
    opacity: '0',
    pointerEvents: 'none',
    transition: 'opacity 160ms, left 220ms, top 220ms, width 220ms, height 220ms',
    transitionTimingFunction: 'cubic-bezier(0.2, 0.8, 0.2, 1)',
  })
  line.dataset.pointing = kind
  document.documentElement.append(line)
  return line
}

function place(line: HTMLElement, element: Element | null) {
  const box = element?.isConnected ? element.getBoundingClientRect() : null
  line.style.opacity = box && box.width > 0 ? '1' : '0'
  if (!box) return
  line.style.left = `${box.left - SPACE}px`
  line.style.top = `${box.top - SPACE}px`
  line.style.width = `${box.width + 2 * SPACE}px`
  line.style.height = `${box.height + 2 * SPACE}px`
}

export function createFrameOf() {
  const [pointed, held] = [createLine('pointed'), createLine('held')]
  let holding: Element | null = null
  // It may scroll or glide away with the panel it is in, which no single event tells.
  const follow = () => {
    place(held, holding)
    requestAnimationFrame(follow)
  }
  follow()
  return {
    point: (element: Element | null) => place(pointed, element === holding ? null : element),
    hold: (element: Element | null) => void (holding = element),
  }
}
