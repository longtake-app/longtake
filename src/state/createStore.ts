import { useSyncExternalStore } from 'react'

export interface Store<State> {
  read: () => State
  change: (changes: Partial<State>) => void
  subscribe: (listener: () => void) => () => void
  /** The part a component shows. It is drawn again only when that part is another. */
  use: <Part>(choose: (state: State) => Part) => Part
}

export function createStore<State extends object>(initial: State): Store<State> {
  let state = initial
  const listeners = new Set<() => void>()
  const read = () => state

  function change(changes: Partial<State>) {
    const names = Object.keys(changes) as (keyof State)[]
    if (names.every((name) => Object.is(state[name], changes[name]))) return
    state = { ...state, ...changes }
    for (const listener of listeners) listener()
  }

  function subscribe(listener: () => void) {
    listeners.add(listener)
    return () => {
      listeners.delete(listener)
    }
  }

  function useStore<Part>(choose: (state: State) => Part) {
    return useSyncExternalStore(subscribe, () => choose(state))
  }

  return { read, change, subscribe, use: useStore }
}
