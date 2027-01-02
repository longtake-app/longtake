import { expect, it } from 'vitest'

import { hideName, namesHidden, withoutNames } from '../development/hiddenNames'
import { wordNames } from '../src/language/words'

it('finds every text of the program again from what is hidden behind it', () => {
  const found = wordNames.map((_name, number) => namesHidden(`abc${hideName(number)}`, wordNames))
  expect(found).toEqual(wordNames.map((name) => [name]))
})

it('finds several in one line and leaves nothing behind', () => {
  const line = `Video${hideName(3)} · Queue${hideName(5)}`
  expect(namesHidden(line, wordNames)).toEqual([wordNames[3], wordNames[5]])
  expect(withoutNames(line)).toBe('Video · Queue')
})
