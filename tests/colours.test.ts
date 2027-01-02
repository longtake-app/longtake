import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it } from 'vitest'

/** Between two hues browsers go round the circle in different directions: blue became pink. */
it('mixes two colours in the same way in every browser', () => {
  const styles = readdirSync('src', { recursive: true, encoding: 'utf8' })
    .filter((name) => name.endsWith('.css'))
    .flatMap((name) => readFileSync(join('src', name), 'utf8').split('\n'))
  const mixes = styles.filter((line) => line.includes('color-mix(in oklch'))
  expect(mixes.length).toBeGreaterThan(0)
  expect(mixes.filter((line) => !line.includes('transparent'))).toEqual([])
})
