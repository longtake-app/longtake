import { expect, it } from 'vitest'

import { setShellForTest } from '../src/bridge/shell'
import type { Shell } from '../src/bridge/shellTypes'
import { changeSettings, settingsStore } from '../src/settings/settingsStore'
import { pretend } from './support/pretend'

it('an answer that comes late does not take back what was chosen after it', async () => {
  const { shell } = await pretend()
  const answers: (() => void)[] = []
  const invoke = (_command: string, values?: Record<string, unknown>) =>
    new Promise((resolve) => {
      const kept = { ...settingsStore.read(), ...(values?.changes as object) }
      answers.push(() => resolve(kept))
    })
  setShellForTest({ ...shell, invoke: invoke as Shell['invoke'] })
  const all = [5, 15, 30].map((skipSeconds) => changeSettings({ skipSeconds }))
  answers[0]!()
  await all[0]
  expect(settingsStore.read().skipSeconds).toBe(30)
  answers.slice(1).forEach((answer) => answer())
  await Promise.all(all)
  expect(settingsStore.read().skipSeconds).toBe(30)
})
