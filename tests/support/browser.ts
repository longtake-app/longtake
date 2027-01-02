import { afterAll } from 'vitest'

/** What browsers have and jsdom has not. Nothing has a size there, so nothing ever changes it. */
class StillObserver implements ResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}

globalThis.ResizeObserver ??= StillObserver

/** What stands in the page and moves through CSS only: here it is at its end at once. */
Element.prototype.getAnimations ??= () => []
HTMLDialogElement.prototype.showModal = function () {
  this.open = true
}
HTMLDialogElement.prototype.close = function () {
  this.open = false
  this.dispatchEvent(new Event('close'))
}

/**
 * Pictures of the screen keep coming while a test holds the clock. Those of jsdom are counted by
 * the same clock: one that is let go between two tests stops every movement of the next ones.
 */
const { setTimeout: wait, clearTimeout: forget } = globalThis
const PICTURE_MILLISECONDS = 16
const waiting = new Map<number, ReturnType<typeof setTimeout>>()
let pictures = 0
window.requestAnimationFrame = (draw) => {
  const picture = (pictures += 1)
  const show = () => {
    waiting.delete(picture)
    draw(performance.now())
  }
  waiting.set(picture, wait(show, PICTURE_MILLISECONDS))
  return picture
}
window.cancelAnimationFrame = (picture) => {
  forget(waiting.get(picture))
  waiting.delete(picture)
}

/** What moves has asked for one more picture, and that must not come when the page is gone. */
const LAST_PICTURE = 50
afterAll(() => new Promise((resolve) => setTimeout(resolve, LAST_PICTURE)))
