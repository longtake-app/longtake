import { afterEach, expect, it } from 'vitest'

import { keepCode, keptCode, readCode, takeCode } from '../src/handset/code'
import { answerOf } from '../src/handset/tunnel'

const filled = (length: number, value: number) => new Array<number>(length).fill(value)
const bytes = [
  1,
  ...[192, 168, 0, 110, 0xc3, 0x50],
  ...filled(16, 0xab),
  ...filled(32, 0x0c),
  ...filled(16, 7),
  ...filled(32, 255),
]
const text = Buffer.from(bytes).toString('base64url')

afterEach(() => sessionStorage.clear())

it('reads where the PC is and how to know it', () => {
  const code = readCode(text)
  expect(code).toMatchObject({
    version: 1,
    door: { address: '192.168.0.110', port: 50000, secret: 'ab'.repeat(16) },
    pass: { identifier: Uint8Array.from(filled(16, 7)), key: Uint8Array.from(filled(32, 255)) },
  })
  expect(code?.door.fingerprint).toBe(
    filled(32, 0)
      .map(() => '0c')
      .join(':'),
  )
})

it('takes nothing else for a code', () => {
  for (const other of ['', 'abc', `${text}AAAA`, text.slice(4), text.replace(/.$/, '!'), '<b>']) {
    expect(readCode(other)).toBeNull()
  }
})

it('keeps it for this tab, and takes it out of the address', () => {
  location.hash = text
  const code = takeCode()
  expect(location.href).not.toContain('#')
  keepCode(code)
  expect(keptCode()).toEqual(code)
  keepCode(null)
  expect(keptCode()).toBeNull()
})

it('tells the browser to accept this PC alone', () => {
  const answer = answerOf(readCode(text)!.door, '0')
  expect(answer).toContain(
    `a=fingerprint:sha-256 ${filled(32, 0)
      .map(() => '0C')
      .join(':')}\r\n`,
  )
  expect(answer).toContain('a=candidate:1 1 UDP 2130706431 192.168.0.110 50000 typ host\r\n')
  expect(answer.match(/a=candidate/g)).toHaveLength(1)
})
