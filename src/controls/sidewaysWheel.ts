import interfaceConfiguration from '../../config/interface.json'

const { distance, pauseMilliseconds } = interfaceConfiguration.sidewaysWheel

type Turn = Pick<WheelEvent, 'deltaX' | 'deltaY' | 'shiftKey'>

/** With Shift held, Windows sends the usual wheel sideways, and that is no wish to go sideways. */
export const isSideways = ({ deltaX, deltaY, shiftKey }: Turn) =>
  !shiftKey && Math.abs(deltaX) > Math.abs(deltaY)

/**
 * A tilted wheel sends one large turn, a thumb wheel and a touchpad many small ones: they are
 * gathered until they are worth a step. To the right is forwards, which is 1.
 */
export function gatherSideways(give: (direction: 1 | -1) => void): (turn: Turn) => void {
  let [gathered, last] = [0, 0]
  return ({ deltaX }) => {
    const now = performance.now()
    const goesOn = now - last < pauseMilliseconds && gathered * deltaX >= 0
    gathered = goesOn ? gathered + deltaX : deltaX
    last = now
    if (Math.abs(gathered) < distance) return
    give(gathered > 0 ? 1 : -1)
    gathered = 0
  }
}
