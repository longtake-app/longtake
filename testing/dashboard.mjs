/**
 * The numbers are shown to whom Cloudflare Access lets in, and to nobody else. It stands in for
 * Access itself, so it is for `wrangler dev` of this PC only, which is told of it:
 * `--var ACCESS_TEAM:http://127.0.0.1:18581 --var ACCESS_AUDIENCE:trial`, then
 * `node testing/dashboard.mjs http://127.0.0.1:18221`.
 */
import assert from 'node:assert/strict'
import { generateKeyPairSync, sign } from 'node:crypto'
import { createServer } from 'node:http'
import { join } from 'node:path'

import { openBrowser } from './ownBrowser.mjs'

const [, , base] = process.argv
const TEAM_PORT = 18581
const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 })
const keys = [{ ...publicKey.export({ format: 'jwk' }), kid: 'trial', alg: 'RS256' }]
const team = createServer((_request, response) => response.end(JSON.stringify({ keys })))
await new Promise((resolve) => team.listen(TEAM_PORT, '127.0.0.1', resolve))

const packed = (content) => Buffer.from(JSON.stringify(content)).toString('base64url')
const claims = {
  iss: `http://127.0.0.1:${TEAM_PORT}`,
  aud: ['trial'],
  exp: Date.now() / 1000 + 600,
}
const text = `${packed({ alg: 'RS256', kid: 'trial' })}.${packed(claims)}`
const pass = `${text}.${sign('sha256', Buffer.from(text), privateKey).toString('base64url')}`

const isRefused = async (headers) =>
  (await fetch(`${base}/api/dashboard?days=7`, { headers })).status === 403
assert.ok(await isRefused({}), 'nobody is let in without a word of Access')
assert.ok(await isRefused({ 'Cf-Access-Jwt-Assertion': `${pass}x` }), 'nor with a forged one')

const browser = await openBrowser(18582)
await browser.size(1400, 1900)
const read = () => ({
  isShut: document.querySelector('.dashboard-problem').checkVisibility(),
  tiles: [...document.querySelectorAll('.tiles strong')].map((each) => each.textContent),
  charts: document.querySelectorAll('.dashboard svg .line, .dashboard svg .column').length,
  countries: document.querySelectorAll('[data-board=countries] .bar').length,
})
await browser.open(`${base}/dashboard/`, 2500)
const shut = await browser.run(read)
assert.ok(shut.isShut && shut.tiles.length === 0, 'the page shows nothing to others')
browser.problems.length = 0

await browser.ask('Network.setExtraHTTPHeaders', { headers: { 'Cf-Access-Jwt-Assertion': pass } })
await browser.open(`${base}/dashboard/`, 4000)
const seen = await browser.run(read)
assert.ok(!seen.isShut, 'the maintainer is let in')
assert.equal(seen.tiles.length, 5)
assert.ok(seen.charts > 1 && seen.countries > 1, 'there is something to see')
await browser.picture(join(import.meta.dirname, 'work', 'dashboard.png'))

await browser.run(() => document.querySelector('[data-board=countries] .bar').click())
await browser.rest(300)
const [visits] = (await browser.run(read)).tiles.map((each) => Number(each.replaceAll(',', '')))
assert.ok(visits > 0 && visits < Number(seen.tiles[0].replaceAll(',', '')), 'of one country only')
assert.deepEqual(browser.problems, [])
await browser.close()
team.close()
console.log('passed: the numbers are there for the maintainer, and for nobody else')
