import { page as phoneConfiguration, version } from '../../config/phone.json'
import type { Device, Order, PicturePlace, Scene } from '../phone/phoneTypes'
import { greeting, openChannel, readPass, SALT, type Channel, type Pass } from './channel'
import { keptPass, keepPass } from './keptPass'

/** The program does not know this phone: a new code is needed. */
const UNKNOWN = 4401
const PICTURE = 'p'.charCodeAt(0)
const PICTURE_MILLISECONDS = 8000

type Said = { kind: 'welcome'; pass: string } | { kind: 'scene'; scene: Scene }

export interface LineNews {
  isOpen: (isOpen: boolean) => void
  /** For good: nothing that this page has lets it in again. */
  isOver: () => void
  scene: (scene: Scene) => void
}

export interface Line {
  order: (order: Order) => void
  /** The address of a picture, or null where there is none. */
  picture: (place: PicturePlace) => Promise<string | null>
}

function deviceNow(): Device {
  const { userAgent, maxTouchPoints } = navigator
  if (/iPhone/.test(userAgent)) return 'iphone'
  // An iPad calls itself a Mac, and no Mac has a screen to touch.
  if (/iPad/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1)) return 'ipad'
  return /Android/.test(userAgent) ? 'android' : 'other'
}

/** Goes to the program, and back to it whenever the phone wakes up or the network returns. */
export function openLine(first: Pass | null, news: LineNews): Line {
  let pass = first ?? keptPass()
  let socket: WebSocket | null = null
  let channel: Channel | null = null
  let tries = 0
  let again: ReturnType<typeof setTimeout> | undefined
  let asked: ((picture: Blob | null) => void) | null = null
  let last: Promise<unknown> = Promise.resolve()

  function say(words: object) {
    if (!channel || socket?.readyState !== WebSocket.OPEN) return false
    socket.send(channel.seal(new TextEncoder().encode(JSON.stringify(words))) as BufferSource)
    return true
  }

  function hear(content: Uint8Array) {
    const [kind, body] = [content[0], content.subarray(1)]
    if (kind === PICTURE) {
      asked?.(body.length > 0 ? new Blob([body as BlobPart], { type: 'image/jpeg' }) : null)
      return
    }
    const said = JSON.parse(new TextDecoder().decode(body)) as Said
    if (said.kind === 'scene') return news.scene(said.scene)
    pass = readPass(said.pass)
    keepPass(said.pass)
  }

  function connect() {
    clearTimeout(again)
    if (!pass) return news.isOver()
    const current = new WebSocket(`ws://${location.host}/talk`)
    const [own, salt] = [pass, crypto.getRandomValues(new Uint8Array(SALT))]
    socket = current
    channel = null
    current.binaryType = 'arraybuffer'
    current.onopen = () => current.send(greeting(version, own, salt) as BufferSource)
    current.onmessage = ({ data }: MessageEvent<ArrayBuffer>) => {
      const bytes = new Uint8Array(data)
      try {
        if (channel) return hear(channel.open(bytes))
        const opened = openChannel(own, salt, bytes.slice(0, SALT))
        // Only the program itself can have sealed this, so here it is the right one.
        opened.open(bytes.slice(SALT))
        channel = opened
        tries = 0
        say({ kind: 'hello', device: deviceNow() })
        news.isOpen(true)
      } catch {
        current.close()
      }
    }
    current.onclose = ({ code }) => {
      if (socket !== current) return
      asked?.(null)
      news.isOpen(false)
      if (code === UNKNOWN) {
        pass = null
        keepPass(null)
        return news.isOver()
      }
      const waits = phoneConfiguration.againMilliseconds
      again = setTimeout(connect, waits[Math.min(tries, waits.length - 1)])
      tries += 1
    }
  }

  async function ask(place: PicturePlace): Promise<string | null> {
    const picture = await new Promise<Blob | null>((resolve) => {
      const timer = setTimeout(() => resolve(null), PICTURE_MILLISECONDS)
      asked = (found) => {
        clearTimeout(timer)
        resolve(found)
      }
      if (!say({ kind: 'picture', place })) asked(null)
    })
    asked = null
    return picture && URL.createObjectURL(picture)
  }

  document.addEventListener('visibilitychange', () => {
    const isGone = socket?.readyState !== WebSocket.OPEN
    if (document.visibilityState === 'visible' && isGone && pass) connect()
  })
  connect()
  return {
    order: (order) => void say({ kind: 'order', order }),
    picture(place) {
      // One after the other: that is how the answers find their questions.
      const next = last.then(() => ask(place))
      last = next
      return next
    },
  }
}
