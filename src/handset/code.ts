/** What the code on the screen says: where the PC is, how to know it, and what lets a phone in. */
import { joined, readPass, type Pass } from './channel'

const ADDRESS = 4
const PORT = 2
const SECRET = 16
const FINGERPRINT = 32
/** For this tab only, and gone with it. The program forgets it when it is closed. */
const KEPT_AS = 'longtake-code'

/** `src-tauri/src/phone/tunnel.rs` writes it. */
export interface Door {
  address: string
  port: number
  secret: string
  fingerprint: string
  bytes: Uint8Array
}

export interface Code {
  version: number
  door: Door
  pass: Pass
}

const hexadecimal = (bytes: Uint8Array, between = '') =>
  Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join(between)

/** As it stands in an address, or nothing for anything else that stands there. */
export function bytesOf(text: string): Uint8Array {
  if (!/^[\w-]+$/.test(text)) return new Uint8Array()
  try {
    const plain = atob(text.replaceAll('-', '+').replaceAll('_', '/'))
    return Uint8Array.from(plain, (character) => character.charCodeAt(0))
  } catch {
    return new Uint8Array()
  }
}

const textOf = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replaceAll('=', '')

function readDoor(bytes: Uint8Array): Door {
  let place = 0
  const next = (length: number) => bytes.slice(place, (place += length))
  const address = next(ADDRESS).join('.')
  const port = new DataView(next(PORT).buffer).getUint16(0)
  const [secret, fingerprint] = [hexadecimal(next(SECRET)), hexadecimal(next(FINGERPRINT), ':')]
  return { address, port, secret, fingerprint, bytes }
}

export function readCode(text: string): Code | null {
  const [version, ...rest] = bytesOf(text)
  const ends = ADDRESS + PORT + SECRET + FINGERPRINT
  const pass = readPass(Uint8Array.from(rest.slice(ends)))
  if (version === undefined || !pass) return null
  return { version, door: readDoor(Uint8Array.from(rest.slice(0, ends))), pass }
}

export const keptCode = (): Code | null => readCode(sessionStorage.getItem(KEPT_AS) ?? '')

export function keepCode(code: Code | null): void {
  if (!code) return sessionStorage.removeItem(KEPT_AS)
  const { identifier, key } = code.pass
  const bytes = joined(Uint8Array.of(code.version), code.door.bytes, identifier, key)
  sessionStorage.setItem(KEPT_AS, textOf(bytes))
}

/** Takes the code out of the address, so that it stays in no history and no shared link. */
export function takeCode(): Code | null {
  const code = readCode(location.hash.slice(1))
  if (location.hash) history.replaceState(null, '', location.pathname + location.search)
  return code
}
