import { createContext, useCallback, useContext, useState } from 'react'

/** What each page of the panel was left at. It lasts for as long as the panel is open. */
export const PanelMemory = createContext<Map<string, unknown> | null>(null)

/** Like `useState`, but still there when the person comes back to the page. */
export function useKept<Value>(name: string, first: Value) {
  const memory = useContext(PanelMemory)
  const [value, setValue] = useState(() =>
    memory?.has(name) ? (memory.get(name) as Value) : first,
  )
  const keep = useCallback(
    (next: Value) => {
      memory?.set(name, next)
      setValue(next)
    },
    [memory, name],
  )
  return [value, keep] as const
}
