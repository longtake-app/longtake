import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'

import { greeting, openChannel, readPass } from '../src/handset/channel'

const filled = (length: number, value: number) => new Uint8Array(length).fill(value)
const pass = { identifier: filled(16, 7), key: filled(32, 1) }
const words = new TextEncoder().encode('play')
const hexadecimal = (bytes: Uint8Array) => Buffer.from(bytes).toString('hex')

/** `src-tauri/src/phone/channel_tests.rs` has the same numbers: both sides were written apart. */
it('is the encryption that the program has', () => {
  const sealed = openChannel(pass, filled(32, 2), filled(32, 3)).seal(words)
  expect(hexadecimal(sealed)).toBe(readFileSync('tests/phone-words.txt', 'utf8').trim())
})

it('opens nothing that was changed or said again', () => {
  const channel = () => openChannel(pass, filled(32, 2), filled(32, 3))
  const own = channel().seal(words)
  expect(() => channel().open(own)).toThrow()
  expect(() => channel().open(new Uint8Array())).toThrow()
  const phone = channel()
  expect(hexadecimal(phone.seal(words))).not.toBe(hexadecimal(phone.seal(words)))
})

it('reads a pass from the address, and nothing else', () => {
  const text = Buffer.from([...pass.identifier, ...pass.key]).toString('base64url')
  expect(readPass(text)).toEqual(pass)
  for (const other of ['', 'abc', `${text}a`, text.replace(/.$/, '!'), '<script>']) {
    expect(readPass(other)).toBeNull()
  }
  expect(greeting(1, pass, filled(32, 2))).toHaveLength(49)
})
