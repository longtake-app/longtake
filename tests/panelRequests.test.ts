import { beforeEach, describe, expect, it, vi } from 'vitest'

import sampleFilm from '../development/sampleFilm.json'
import type { Extension, Permission } from '../src/extensions/extensionTypes'
import { panelActions } from '../src/extensions/panelActions'
import { answerPanel } from '../src/extensions/panelRequests'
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
    expect(asked[0]).toEqual(['seek', sampleFilm.duration, 'absolute+exact'])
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

  it('sees and changes the queue, but opens no files of the person', async () => {
    const queue = panel(['queue'])
    const entries = (await answerPanel(queue, 'readQueue', {})) as { isCurrent: boolean }[]
    expect(entries.filter((entry) => entry.isCurrent)).toHaveLength(1)
    await answerPanel(queue, 'addAddress', { address: 'https://example.com/a.mp4' })
    expect(asked).toEqual([['loadfile', 'https://example.com/a.mp4', 'append']])
    for (const address of ['C:\\Windows\\win.ini', 'file:///C:/a.mkv', 'av://lavfi:test']) {
      await expect(answerPanel(queue, 'addAddress', { address })).rejects.toThrow('address')
    }
    await expect(answerPanel(queue, 'removePlace', { place: 99 })).rejects.toThrow('no place')
  })

  it('reaches of mpv only what is listed', async () => {
    const engine = panel(['engine'])
    await answerPanel(engine, 'setEngine', { name: 'brightness', value: 10 })
    await answerPanel(engine, 'runEngine', { command: 'frame-step' })
    expect(asked).toEqual([['set_property', 'brightness', 10], ['frame-step']])
    const refused: [string, object][] = [
      ['setEngine', { name: 'input-ipc-server', value: 'x' }],
      ['setEngine', { name: 'scripts', value: 'evil.lua' }],
      ['setEngine', { name: 'brightness', value: { deep: 1 } }],
      ['readEngine', { name: 'path' }],
      ['readEngine', { name: 'options/script-opts' }],
      ['runEngine', { command: 'run', options: ['calc.exe'] }],
      ['runEngine', { command: 'loadfile', options: ['C:\\a.mkv'] }],
      ['runEngine', { command: 'frame-step', options: 'x' }],
    ]
    for (const [action, values] of refused) {
      await expect(answerPanel(engine, action, values), JSON.stringify(values)).rejects.toThrow()
    }
  })
})
