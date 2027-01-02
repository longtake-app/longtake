import { page as phoneConfiguration, silenceSeconds, version } from '../../config/phone.json'
import type { Device, Order, PicturePlace, Scene } from '../phone/phoneTypes'
import { greeting, openChannel, readPass, SALT, type Channel } from './channel'
import { bytesOf, keepCode, keptCode, type Code } from './code'
import { openTunnel, type Tunnel } from './tunnel'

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
export function openLine(first: Code | null, news: LineNews): Line {
  let code = first ?? keptCode()
  let tunnel: Tunnel | null = null
  let channel: Channel | null = null
  let tries = 0
  let again: ReturnType<typeof setTimeout> | undefined
  let hiddenAt = 0
  let asked: ((picture: Blob | null) => void) | null = null
  let last: Promise<unknown> = Promise.resolve()

  function say(words: object) {
    if (!channel || !tunnel) return false
    return tunnel.say(channel.seal(new TextEncoder().encode(JSON.stringify(words))))
  }

  function hear(content: Uint8Array) {
    const [kind, body] = [content[0], content.subarray(1)]
    if (kind === PICTURE) {
      asked?.(body.length > 0 ? new Blob([body as BlobPart], { type: 'image/jpeg' }) : null)
      return
    }
    const said = JSON.parse(new TextDecoder().decode(body)) as Said
    if (said.kind === 'scene') return news.scene(said.scene)
    const pass = readPass(bytesOf(said.pass))
    code = code && pass && { ...code, pass }
    keepCode(code)
  }

  function end() {
    code = null
    keepCode(null)
    news.isOver()
  }

  /** Told at once: what is pressed from now on would reach nobody. */
  function leave() {
    const former = tunnel
    tunnel = null
    channel = null
    if (!former) return
    former.close()
    asked?.(null)
    news.isOpen(false)
  }

  function connect() {
    clearTimeout(again)
    leave()
    // A code of another version is one for a page that this is not.
    if (code?.version !== version) return end()
    const [{ door, pass }, salt] = [code, crypto.getRandomValues(new Uint8Array(SALT))]
    const current = openTunnel(door, {
      isOpen: () => void current.say(greeting(version, pass, salt)),
      hears(bytes) {
        try {
          if (channel) return hear(channel.open(bytes))
          const opened = openChannel(pass, salt, bytes.slice(0, SALT))
          // Only the program itself can have sealed this, so here it is the right one.
          opened.open(bytes.slice(SALT))
          channel = opened
          tries = 0
          say({ kind: 'hello', device: deviceNow() })
          news.isOpen(true)
        } catch {
          current.close()
        }
      },
      isClosed(isOver) {
        if (tunnel !== current) return
        leave()
        if (isOver) return end()
        const waits = phoneConfiguration.againMilliseconds
        again = setTimeout(connect, waits[Math.min(tries, waits.length - 1)])
        tries += 1
      },
    })
    tunnel = current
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
    if (document.visibilityState === 'hidden') return void (hiddenAt = performance.now())
    // The PC lets go of a phone that has slept for so long, even if this page has not noticed yet.
    const hasSlept = performance.now() - hiddenAt > silenceSeconds * 1000
    if (code && (!tunnel || hasSlept)) connect()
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
