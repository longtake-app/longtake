import { afterEach, expect, it, vi } from 'vitest'

import { silenceSeconds, version } from '../config/phone.json'
import type { Code } from '../src/handset/code'
import { openLine } from '../src/handset/line'
import type { TunnelNews } from '../src/handset/tunnel'

const tunnels: TunnelNews[] = []
vi.mock('../src/handset/tunnel', () => ({
  openTunnel: (_door: unknown, news: TunnelNews) => {
    tunnels.push(news)
    return { say: () => true, close: () => news.isClosed(false) }
  },
}))
vi.mock('../src/handset/channel', async (original) => ({
  ...(await original<object>()),
  openChannel: () => ({ seal: (words: unknown) => words, open: (words: unknown) => words }),
}))

const empty = new Uint8Array()
const door = { address: '', port: 0, secret: '', fingerprint: '', bytes: empty }
const code: Code = { version, door, pass: { identifier: empty, key: empty } }

function show(state: DocumentVisibilityState) {
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue(state)
  document.dispatchEvent(new Event('visibilitychange'))
}

afterEach(() => vi.restoreAllMocks())

it('says that it is away as soon as the phone wakes up, until it is there again', () => {
  const now = vi.spyOn(performance, 'now').mockReturnValue(0)
  const isOpen = vi.fn()
  openLine(code, { isOpen, isOver: vi.fn(), scene: vi.fn() })
  tunnels[0]!.hears(empty)
  expect(isOpen.mock.lastCall).toEqual([true])

  show('hidden')
  now.mockReturnValue(silenceSeconds * 1000 + 1)
  show('visible')
  expect(isOpen.mock.lastCall, 'what is pressed now would reach nobody').toEqual([false])
  tunnels[1]!.hears(empty)
  expect(isOpen.mock.lastCall).toEqual([true])
  expect(tunnels).toHaveLength(2)
})
