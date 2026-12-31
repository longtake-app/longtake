/**
 * For values that change with every picture on the screen: the engine gets the next one when it is
 * done with the last, and those in between are left out instead of queueing up behind the hand.
 */
export function onlyLatest<Value>(
  send: (value: Value) => Promise<unknown>,
): (value: Value) => void {
  let next: { value: Value } | null = null
  let isBusy = false

  async function work() {
    isBusy = true
    while (next) {
      const { value } = next
      next = null
      await send(value).catch(() => undefined)
    }
    isBusy = false
  }

  return (value) => {
    next = { value }
    if (!isBusy) void work()
  }
}
