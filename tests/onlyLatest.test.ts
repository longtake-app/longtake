import { expect, it } from 'vitest'

import { onlyLatest } from '../src/engine/onlyLatest'

it('leaves out what is overtaken, and never the last one', async () => {
  const sent: number[] = []
  const done: (() => void)[] = []
  const send = onlyLatest((value: number) => {
    sent.push(value)
    return new Promise<void>((resolve) => done.push(resolve))
  })
  for (const value of [1, 2, 3, 4]) send(value)
  expect(sent).toEqual([1])
  done.shift()!()
  await new Promise((resolve) => setTimeout(resolve))
  expect(sent).toEqual([1, 4])
})
