/**
 * Connects this page to the PC itself, without a server in between. The browser wants an answer of
 * the other side before it begins; the code already says all that stands in it. It only accepts
 * the certificate whose fingerprint was in the code.
 */
import { greetingMilliseconds } from '../../config/phone.json'
import { joined } from './channel'
import type { Door } from './code'

/** `src-tauri/src/phone/visitor.rs` puts one of these before each piece. */
const MORE = 0
const LAST = 1
const OVER = 2
/** The same as in `src-tauri/src/phone/tunnel.rs`. */
const NAME = 'longtake'
const CHANNEL = 0
const ROUTE = '1 1 UDP 2130706431'

export interface TunnelNews {
  isOpen: () => void
  hears: (words: Uint8Array) => void
  /** Once, whatever the reason. It is over when trying again is of no use. */
  isClosed: (isOver: boolean) => void
}

export interface Tunnel {
  say: (words: Uint8Array) => boolean
  close: () => void
}

export const answerOf = ({ address, port, secret, fingerprint }: Door, section: string) =>
  [
    'v=0',
    'o=- 1 1 IN IP4 0.0.0.0',
    's=-',
    't=0 0',
    'a=ice-lite',
    `a=group:BUNDLE ${section}`,
    `m=application ${port} UDP/DTLS/SCTP webrtc-datachannel`,
    `c=IN IP4 ${address}`,
    `a=mid:${section}`,
    `a=ice-ufrag:${NAME}`,
    `a=ice-pwd:${secret}`,
    `a=fingerprint:sha-256 ${fingerprint.toUpperCase()}`,
    'a=setup:passive',
    'a=sctp-port:5000',
    `a=candidate:${ROUTE} ${address} ${port} typ host`,
    'a=end-of-candidates',
    '',
  ].join('\r\n')

export function openTunnel(door: Door, news: TunnelNews): Tunnel {
  const peer = new RTCPeerConnection()
  const line = peer.createDataChannel(NAME, { negotiated: true, id: CHANNEL })
  let pieces: Uint8Array[] = []
  let isClosed = false
  const giveUp = setTimeout(() => close(false), greetingMilliseconds)

  function close(isOver: boolean) {
    if (isClosed) return
    isClosed = true
    clearTimeout(giveUp)
    peer.close()
    news.isClosed(isOver)
  }

  line.binaryType = 'arraybuffer'
  line.onopen = () => {
    clearTimeout(giveUp)
    news.isOpen()
  }
  line.onclose = () => close(false)
  line.onmessage = ({ data }: MessageEvent<ArrayBuffer>) => {
    if (isClosed) return
    const bytes = new Uint8Array(data)
    if (bytes[0] === OVER) return close(true)
    if (bytes[0] !== MORE && bytes[0] !== LAST) return close(false)
    pieces.push(bytes.subarray(1))
    if (bytes[0] === MORE) return
    const words = joined(...pieces)
    pieces = []
    news.hears(words)
  }
  // In a home a way that is lost for some seconds is gone, and a new one is there at once.
  peer.onconnectionstatechange = () => {
    if (['disconnected', 'failed', 'closed'].includes(peer.connectionState)) close(false)
  }

  async function begin() {
    const offer = await peer.createOffer()
    await peer.setLocalDescription(offer)
    const section = /^a=mid:(\S+)/m.exec(offer.sdp ?? '')?.[1] ?? '0'
    await peer.setRemoteDescription({ type: 'answer', sdp: answerOf(door, section) })
  }
  begin().catch((problem: unknown) => {
    if (!isClosed) console.warn(problem)
    close(false)
  })

  return {
    say(words) {
      if (line.readyState !== 'open') return false
      line.send(words as Uint8Array<ArrayBuffer>)
      return true
    },
    close: () => close(false),
  }
}
