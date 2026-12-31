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
