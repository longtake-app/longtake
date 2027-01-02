import type { Phone, Scene } from '../src/phone/phoneTypes'
import type { PretendedEngine } from './pretendedEngine'
import { soon } from './pretendedNetwork'
import { openRemoteChannel, type RemoteWord } from './remoteChannel'
import sampleCode from './sampleCode.json'

const JOINS_MILLISECONDS = 1500

/**
 * A browser has no door to open. Its code leads to the website, and a phone comes by itself with
 * `?phone`, or from the frame beside it with `?remote`.
 */
export function pretendedPhones({ listeners }: PretendedEngine) {
  const hasPhone = new URLSearchParams(window.location.search).has('phone')
  let phones: Phone[] = []
  let last: Scene | null = null
  const change = (next: Phone[]) => {
    phones = next
    listeners.get('phone-news')?.(phones)
  }
  const join = (device: Phone['device']) => change([{ number: 1, device, isHere: true }])
  const channel = openRemoteChannel((word: RemoteWord) => {
    if (word.kind === 'order' && phones.length > 0) listeners.get('phone-order')?.(word.order)
    if (word.kind !== 'hello') return
    if (phones.length === 0) join('other')
    if (last) channel?.say({ kind: 'scene', scene: last })
  })
  return {
    phone_show: () =>
      soon(() => {
        if (hasPhone) setTimeout(() => join('iphone'), JOINS_MILLISECONDS)
        return sampleCode
      }),
    phone_hide: () => undefined,
    phone_tell: ({ scene }: Record<string, unknown>) => {
      last = scene as Scene
      channel?.say({ kind: 'scene', scene: last })
    },
    phone_remove: ({ number }: Record<string, unknown>) =>
      change(phones.filter((each) => each.number !== number)),
    phone_end: () => change([]),
  }
}
