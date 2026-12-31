import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { Extension, Permission } from '../src/extensions/extensionTypes'
import { answerPanel, panelActions } from '../src/extensions/panelRequests'
import { pretend } from './support/pretend'

const panel = (permissions: Permission[]) =>
  ({ identifier: 'example.panel', permissions }) as Extension

let asked: unknown[][]
beforeEach(async () => {
  const { engine } = await pretend()
  engine.start(100)
  asked = engine.asked
})

describe('what a panel asks for', () => {
  it('is refused without the permission for it', async () => {
    for (const [action, { permission }] of Object.entries(panelActions)) {
      await expect(answerPanel(panel([]), action, {}), action).rejects.toThrow(permission)
    }
    expect(asked).toEqual([])
  })

  it('is done when it was agreed to', async () => {
    await answerPanel(panel(['controlPlayback']), 'seek', { seconds: 30 })
    expect(asked).toEqual([['seek', 30, 'absolute+exact']])
  })

  it('cannot be anything but the known actions', async () => {
    const all = panel(['controlPlayback', 'readPlayback', 'storage', 'network'])
    for (const action of ['engine_command', 'constructor', '__proto__', undefined]) {
      await expect(answerPanel(all, action, {})).rejects.toThrow('there is no')
    }
  })

  it('stays within the film', async () => {
    const control = panel(['controlPlayback'])
    await answerPanel(control, 'seek', { seconds: 1e9 })
    expect(asked[0]).toEqual(['seek', 1422, 'absolute+exact'])
    await expect(answerPanel(control, 'seek', { seconds: 'soon' })).rejects.toThrow('a number')
  })

  it('reaches only the storage of its own', async () => {
    const invoke = vi.fn(async () => ({}))
    await pretend({ invoke: invoke as never })
    await answerPanel(panel(['storage']), 'writeStorage', {
      identifier: 'example.other',
      content: { mark: 1 },
    })
    expect(invoke).toHaveBeenCalledWith('extension_storage_write', {
      identifier: 'example.panel',
      content: { mark: 1 },
    })
  })
})
