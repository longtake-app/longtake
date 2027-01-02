/**
 * The phone's end of `src-tauri/src/phone/channel.rs`, where it is explained. Browsers keep their
 * own encryption for pages with a certificate, which an address in a home cannot have, so the
 * functions come from the audited Noble libraries.
 */
import { chacha20poly1305 } from '@noble/ciphers/chacha.js'
import { hkdf } from '@noble/hashes/hkdf.js'
import { sha256 } from '@noble/hashes/sha2.js'

const KEY = 32
const IDENTIFIER = 16
export const SALT = 32
const NONCE = 12
const COUNT = 8
const PURPOSE = new TextEncoder().encode('longtake phone')

export interface Pass {
  identifier: Uint8Array
  key: Uint8Array
}

const joined = (...parts: Uint8Array[]) => {
  const whole = new Uint8Array(parts.reduce((length, part) => length + part.length, 0))
  let place = 0
  for (const part of parts) {
    whole.set(part, place)
    place += part.length
  }
  return whole
}

/** As it stands behind the "#", or null for anything else that stands there. */
export function readPass(text: string): Pass | null {
  if (!/^[\w-]{64}$/.test(text)) return null
  const plain = atob(text.replaceAll('-', '+').replaceAll('_', '/'))
  const bytes = Uint8Array.from(plain, (character) => character.charCodeAt(0))
  return { identifier: bytes.slice(0, IDENTIFIER), key: bytes.slice(IDENTIFIER) }
}

export const greeting = (version: number, { identifier }: Pass, salt: Uint8Array) =>
  joined(Uint8Array.of(version), identifier, salt)

function direction(key: Uint8Array) {
  let count = 0n
  return () => {
    const nonce = new Uint8Array(NONCE)
    new DataView(nonce.buffer).setBigUint64(NONCE - COUNT, count, true)
    count += 1n
    return chacha20poly1305(key, nonce)
  }
}

export interface Channel {
  seal: (words: Uint8Array) => Uint8Array
  /** Throws for anything that the program has not said, or not as its next word. */
  open: (sealed: Uint8Array) => Uint8Array
}

export function openChannel(pass: Pass, ours: Uint8Array, theirs: Uint8Array): Channel {
  const purpose = joined(PURPOSE, pass.identifier)
  const keys = hkdf(sha256, pass.key, joined(ours, theirs), purpose, 2 * KEY)
  const [saying, hearing] = [direction(keys.slice(0, KEY)), direction(keys.slice(KEY))]
  return {
    seal: (words) => saying().encrypt(words),
    open: (sealed) => hearing().decrypt(sealed),
  }
}
