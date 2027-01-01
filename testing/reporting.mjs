/**
 * The page where problems are reported takes the versions that the program gives, and nothing else:
 * `node testing/reporting.mjs https://longtakeplayer.com`.
 */
import assert from 'node:assert/strict'
import { join } from 'node:path'

import { openBrowser } from './ownBrowser.mjs'

const [, , base] = process.argv
const VERSIONS = 'Longtake 0.2.13, mpv 0.42.0, Windows 26100.1'
const browser = await openBrowser(18240)
await browser.size(1280, 1500)

const read = () => {
  const find = (name) => document.querySelector(`[data-report="${name}"]`)
  return {
    isKnown: find('known').checkVisibility(),
    isUnknown: find('unknown').checkVisibility(),
    github: find('github').href,
    mail: find('mail').href,
    shown: find('versions').textContent,
  }
}
/** A page whose address changes behind the "#" only is not loaded anew. */
const open = async (address) => {
  await browser.open('about:blank', 100)
  await browser.open(address, 1200)
  return browser.run(read)
}

for (const page of ['report/', 'th/report/']) {
  const plain = await open(`${base}/${page}`)
  assert.deepEqual([plain.isKnown, plain.isUnknown], [false, true])
  assert.ok(plain.github.endsWith('/issues/new?template=problem.yml'), plain.github)
  const filled = await open(`${base}/${page}#0.2.13/0.42.0/26100.1`)
  assert.deepEqual([filled.isKnown, filled.isUnknown, filled.shown], [true, false, VERSIONS])
  assert.equal(new URL(filled.github).searchParams.get('versions'), VERSIONS)
  assert.ok(decodeURIComponent(filled.mail).endsWith(VERSIONS), filled.mail)
  await browser.picture(join(import.meta.dirname, 'work', `${page.replaceAll('/', '-')}filled.png`))
  const strange = await open(`${base}/${page}#<img src=x>/1/2`)
  assert.equal(strange.isKnown, false, 'what is not a version is left out')
}
await browser.close()
console.log('passed: versions go into the report, and only versions')
