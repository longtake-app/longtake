/** A drawn pointer, which shows what is pressed: the real one belongs to whoever works here. */
const STEPS = 6
const ARROW = `<i></i><svg width="26" height="30" viewBox="0 0 26 30"><path
  d="M3 2.5v20.6l5.3-4.9 3.5 8.2 4-1.7-3.5-8h7.2z" fill="#fff" stroke="#111"
  stroke-width="1.6" stroke-linejoin="round"/></svg>`

export function pointerOf({ ask, run, rest }) {
  const place = (x, y) =>
    run(
      (left, top, arrow) => {
        document.querySelector('#pointer')?.remove()
        const pointer = document.createElement('div')
        pointer.id = 'pointer'
        pointer.innerHTML = arrow
        pointer.style = `position: fixed; inset: 0 auto auto 0; z-index: 2147483647;
          margin: 0; padding: 0; border: 0; background: none; overflow: visible;
          pointer-events: none; filter: drop-shadow(0 2px 5px rgb(0 0 0 / 0.5));
          transform: translate(${left}px, ${top}px)`
        pointer.querySelector('i').style = `position: absolute; inset: -19px auto auto -19px;
          width: 44px; height: 44px; border-radius: 50%; opacity: 0;
          background: rgb(255 255 255 / 0.55)`
        window.pointerPlace = [left, top]
        // A window in which nothing moves gives the camera no pictures.
        pointer
          .querySelector('svg')
          .animate([{ opacity: 1 }, { opacity: 0.99 }], { duration: 300, iterations: Infinity })
        pointer.popover = 'manual'
        document.body.append(pointer)
        pointer.showPopover()
      },
      x,
      y,
      ARROW,
    )

  async function glide(x, y, milliseconds = 650) {
    await run(
      (left, top, duration) => {
        // Above a question too, which opened after it.
        document.querySelector('#pointer').hidePopover()
        document.querySelector('#pointer').showPopover()
        const way = [window.pointerPlace, [left, top]]
        window.pointerPlace = [left, top]
        document.querySelector('#pointer').animate(
          way.map(([across, down]) => ({ transform: `translate(${across}px, ${down}px)` })),
          { duration, easing: 'cubic-bezier(0.45, 0.05, 0.2, 1)', fill: 'forwards' },
        )
      },
      x,
      y,
      milliseconds,
    )
    for (let step = 1; step <= STEPS; step += 1) {
      await rest(milliseconds / STEPS)
      const before = STEPS - step
      // Only this page hears of it, so that what lies there lights up.
      const move = { type: 'mouseMoved', x: x - before * 6, y }
      if (before < 2) await ask('Input.dispatchMouseEvent', move)
    }
  }

  const find = (name, within, position) =>
    run(
      (wanted, scope, number) => {
        const buttons = [...document.querySelectorAll(`${scope} button`)]
        const called = (each) => (each.ariaLabel || each.textContent).trim()
        const isSeen = (each) => each.getBoundingClientRect().width > 0
        const seen = buttons.filter(isSeen)
        const exact = seen.filter((each) => called(each) === wanted)
        const similar = seen.filter((each) => called(each).startsWith(wanted))
        const found = exact[number] ?? similar[number]
        if (!found) throw new Error(`no "${wanted}" among ${buttons.map(called)}`)
        window.pointerTarget = found
        const { x, y, width, height } = found.getBoundingClientRect()
        return [x + Math.min(width / 2, 90), y + Math.min(height / 2, 66)]
      },
      name,
      within,
      position,
    )

  async function press(name, { within = '', position = 0, milliseconds = 650 } = {}) {
    await glide(...(await find(name, within, position)), milliseconds)
    await rest(200)
    await run(() => {
      const ring = [
        { opacity: 1, scale: 0.3 },
        { opacity: 0, scale: 1.3 },
      ]
      document.querySelector('#pointer i').animate(ring, { duration: 460, easing: 'ease-out' })
      window.pointerTarget.click()
    })
  }
  return { place, glide, press }
}
