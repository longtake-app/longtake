import { webcrypto } from 'node:crypto'
import { afterEach, describe, expect, it, vi } from 'vitest'

import * as numbers from '../website/script/dashboard/numbers.mjs'
import { isOwner } from '../website/server/owner.mjs'
import site from '../website/site.json'
import words from '../website/words/dashboard.th.json'

const TEAM = 'https://team.test'
const AUDIENCE = 'our-page'
const settings = { ACCESS_TEAM: TEAM, ACCESS_AUDIENCE: AUDIENCE }
const KIND = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }
const SIZE = { modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]) }
const keys = await webcrypto.subtle.generateKey({ ...KIND, ...SIZE }, true, ['sign', 'verify'])
const open = await webcrypto.subtle.exportKey('jwk', keys.publicKey)

const packed = (content: object) => Buffer.from(JSON.stringify(content)).toString('base64url')
const soon = () => Math.floor(Date.now() / 1000) + 60
async function answer(claims: object, head: object = { alg: 'RS256', kid: 'one' }) {
  const all = { iss: TEAM, aud: [AUDIENCE], exp: soon(), ...claims }
  const text = `${packed(head)}.${packed(all)}`
  const sign = await webcrypto.subtle.sign(KIND, keys.privateKey, Buffer.from(text))
  return `${text}.${Buffer.from(sign).toString('base64url')}`
}
const asked = (assertion?: string) =>
  new Request('https://site.test/api/dashboard', {
    headers: assertion ? { 'Cf-Access-Jwt-Assertion': assertion } : {},
  })

describe('the door of the dashboard', () => {
  afterEach(() => vi.unstubAllGlobals())
  const serveKeys = () =>
    vi.stubGlobal('fetch', async () => Response.json({ keys: [{ ...open, kid: 'one' }] }))

  it('opens for what Cloudflare Access has signed for this page', async () => {
    serveKeys()
    expect(await isOwner(asked(await answer({})), settings)).toBe(true)
  })

  it('stays shut for everything else', async () => {
    serveKeys()
    const good = await answer({})
    const [head, , sign] = good.split('.')
    const forged = `${head}.${packed({ iss: TEAM, aud: [AUDIENCE], exp: soon(), more: 1 })}.${sign}`
    const wrong = [
      undefined,
      'nonsense',
      forged,
      await answer({ aud: ['another-page'] }),
      await answer({ iss: 'https://another.test' }),
      await answer({ exp: soon() - 120 }),
      await answer({}, { alg: 'none', kid: 'one' }),
      await answer({}, { alg: 'RS256', kid: 'two' }),
    ]
    for (const each of wrong) expect(await isOwner(asked(each), settings), each).toBe(false)
  })

  it('stays shut when nobody has set it up', async () => {
    serveKeys()
    const good = await answer({})
    expect(await isOwner(asked(good), {})).toBe(false)
    expect(await isOwner(asked(good), { ...settings, ACCESS_AUDIENCE: '' })).toBe(false)
  })
})

describe('the numbers', () => {
  const rows = [
    { day: '2027-01-01', what: 'page:index', country: 'TH', count: 3 },
    { day: '2027-01-03', what: 'page:index', country: 'JP', count: 4 },
    { day: '2027-01-03', what: 'installer', country: 'JP', count: 1 },
  ]
  it('fill the days on which nothing happened', () => {
    const days = numbers.lastDays(3, Date.parse('2027-01-03T12:00:00Z'))
    const visits = rows.filter(numbers.isVisit)
    expect(numbers.byDay(visits, days).map(([, count]) => count)).toEqual([3, 0, 4])
    expect(numbers.sums(visits, ({ country }) => country)[0]).toEqual(['JP', 4])
  })

  it('are safe to open as a table', () => {
    expect(numbers.toTable([['=1+1', 'a "b", c', 2]])).toBe(`'=1+1,"a ""b"", c",2`)
  })

  it('have a name for everything that is counted', () => {
    for (const page of [...site.pages, 'missing']) expect(words).toHaveProperty([`page.${page}`])
    for (const what of site.counted) expect(words).toHaveProperty([`press.${what}`])
  })
})
