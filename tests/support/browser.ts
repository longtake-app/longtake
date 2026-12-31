/** What browsers have and jsdom has not. Nothing has a size there, so nothing ever changes it. */
class StillObserver implements ResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}

globalThis.ResizeObserver ??= StillObserver
