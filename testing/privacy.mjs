/**
 * The website does what its page about privacy says: no cookies, and nothing from other places but
 * what is named there: `node testing/privacy.mjs https://longtakeplayer.com`.
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { openBrowser } from './ownBrowser.mjs'

const [, , base] = process.argv
const site = JSON.parse(readFileSync(join(import.meta.dirname, '../website/site.json'), 'utf8'))
/** Cloudflare puts its counter into the pages by itself; the page about privacy names it. */
const NAMED = new Set([new URL(base).host, 'static.cloudflareinsights.com'])
const PRIVATE = '0.2.13/0.42.0/26100.1'

const browser = await openBrowser(18571)
const strange = new Set()
const sent = []
browser.hear('Network.requestWillBeSent', ({ request: { url, postData } }) => {
  const { host, protocol } = new URL(url)
  if (protocol.startsWith('http') && !NAMED.has(host)) strange.add(host)
  if (postData) sent.push(postData)
})
for (const page of site.pages) {
  await browser.open(`${base}/${page === 'index' ? '' : `${page}/`}`, 1800)
}
await browser.open('about:blank', 100)
await browser.open(`${base}/report/#${PRIVATE}`, 2500)
const { cookies } = await browser.ask('Storage.getCookies')
await browser.close()
assert.deepEqual([...strange], [], 'nothing comes from a place that is not named')
assert.deepEqual(cookies, [], 'no cookies')
assert.ok(!sent.some((each) => each.includes('26100')), 'the versions in a report stay here')
console.log(`passed: ${site.pages.length} pages keep to what the page about privacy says`)
