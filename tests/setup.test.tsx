import { act, cleanup, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, test } from 'vitest'

import configuration from '../config/setup.json'
import english from '../languages/setup/en.json'
import { setShellForTest } from '../src/bridge/shell'
import type { Shell } from '../src/bridge/shellTypes'
import { setupStore, showQuestion } from '../src/setup/setupStore'
import type { Outcome, SetupFacts, Wishes } from '../src/setup/setupTypes'
import { SetupWindow } from '../src/setup/SetupWindow'
import { shareOfWhole } from '../src/setup/shares'
import { addsEngine, begin } from '../src/setup/work'

const books = import.meta.glob<Record<string, string>>('../languages/setup/*.json', {
  import: 'default',
  eager: true,
})
const facts: SetupFacts = {
  isUninstalling: false,
  standing: 'fresh',
  version: '2.0.0',
  installedVersion: null,
  folder: 'C:\\Longtake',
  language: 'automatic',
  hasEngine: false,
  canAddEngine: true,
}
let asked: Wishes | null = null
let answer: () => Promise<Outcome>

beforeEach(() => {
  asked = null
  answer = async () => 'done'
  document.documentElement.dataset.motion = 'reduced'
  const invoke = async (command: string, values?: Record<string, unknown>) => {
    if (command !== 'setup_begin') return undefined
    asked = values?.wishes as Wishes
    return answer()
  }
  setShellForTest({ invoke } as unknown as Shell)
  setupStore.change({ wantsEngine: true, enginePath: null, folder: '', language: 'en' })
})
afterEach(cleanup)

test('every language of the installer has every word and every place for a number', () => {
  const placesIn = (words: string) => (words.match(/\{\w+\}/g) ?? []).sort()
  expect(Object.keys(books)).toHaveLength(configuration.languages.length)
  for (const code of configuration.languages) {
    const book = books[`../languages/setup/${code}.json`]!
    expect(Object.keys(book)).toEqual(Object.keys(english))
    for (const [name, words] of Object.entries(english)) {
      expect(placesIn(book[name]!), `${code} ${name}`).toEqual(placesIn(words))
    }
  }
})

test('in Korean no particle follows a number, because it would change with the number', () => {
  const korean = Object.values(books['../languages/setup/ko.json']!)
  expect(korean.filter((words) => /\}(을|를|이|가|은|는|으로|로)(\s|$|\.)/.test(words))).toEqual([])
})

test('the share of the whole only rises, with mpv and without it', () => {
  const steps = ['preparing', 'copying', 'engineFetching', 'engineAdding', 'finishing'] as const
  for (const withEngine of [true, false]) {
    const wanted = steps.filter((step) => withEngine || !step.startsWith('engine'))
    const shares = wanted.flatMap((step) =>
      [0, 0.5, 1].map((share) => shareOfWhole({ step, share, fetched: 0, whole: 0 }, withEngine)),
    )
    expect(shares).toEqual([...shares].sort((one, other) => one - other))
    expect(shares.at(-1)).toBe(1)
  }
})

test('mpv comes along only where it is missing and Windows can fetch it', () => {
  showQuestion(facts)
  expect(addsEngine()).toBe(true)
  showQuestion({ ...facts, hasEngine: true })
  expect(addsEngine()).toBe(false)
  showQuestion({ ...facts, canAddEngine: false })
  expect(addsEngine()).toBe(false)
  showQuestion({ ...facts, standing: 'older', installedVersion: '1.0.0' })
  expect(addsEngine()).toBe(false)
})

test('nothing of a language that nobody chose is written into the settings', async () => {
  showQuestion({ ...facts, hasEngine: true })
  await begin()
  expect(asked).toMatchObject({ language: null, wantsEngine: false, closesRunning: false })
  expect(setupStore.read()).toMatchObject({ stage: 'end', end: 'install', line: 1 })
})

test('an update that is cancelled says that the version before is still there', async () => {
  answer = async () => 'cancelled'
  showQuestion({ ...facts, standing: 'older', installedVersion: '1.0.0' })
  await begin()
  expect(setupStore.read()).toMatchObject({ end: 'kept', line: 1, isFilled: true })
})

test('a program that is open is not closed before somebody said so', async () => {
  answer = async () => Promise.reject({ kind: 'running' })
  showQuestion({ ...facts, standing: 'older', installedVersion: '1.0.0' })
  render(<SetupWindow />)
  await act(() => begin())
  expect(screen.getByRole('heading', { name: english['running.title'] })).toBeTruthy()
  expect(asked?.closesRunning).toBe(false)
})
