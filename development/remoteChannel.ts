import type { Order, Scene } from '../src/phone/phoneTypes'

/** What the pretended PC and the pretended phone tell each other. */
export type RemoteWord =
  { kind: 'hello' } | { kind: 'scene'; scene: Scene } | { kind: 'order'; order: Order }

const NAME = 'longtake-remote'

/**
 * `?remote`, for the page of the website with a player and a phone beside it. Frames of one tab
 * share its session, so a phone never reaches the player of another tab.
 */
export function openRemoteChannel(hear: (word: RemoteWord) => void) {
  if (!new URLSearchParams(window.location.search).has('remote')) return null
  const tab = sessionStorage.getItem(NAME) ?? crypto.randomUUID()
  sessionStorage.setItem(NAME, tab)
  const channel = new BroadcastChannel(`${NAME} ${tab}`)
  channel.onmessage = ({ data }: MessageEvent<RemoteWord>) => hear(data)
  return { say: (word: RemoteWord) => channel.postMessage(word) }
}
