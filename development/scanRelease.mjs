/**
 * Has an installer looked at by the engines of VirusTotal, and writes down what they say:
 * `node development/scanRelease.mjs <folder> <file for the result>`. The key is in `VT_API_KEY`.
 * What is sent there is shared with the makers of these engines, so it is only for a release.
 */
import { createHash } from 'node:crypto'
import { appendFileSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { setTimeout as rest } from 'node:timers/promises'

import { heading, sign } from './releaseNotes.mjs'

const SERVICE = 'https://www.virustotal.com/api/v3'
const PAGE = 'https://www.virustotal.com/gui/file'
/** A free key may ask four times a minute. */
const PAUSE_MILLISECONDS = 16_000
const MOST_LOOKS = 60
const ALARMS = ['malicious', 'suspicious']
const ANSWERS = [...ALARMS, 'undetected', 'harmless']

const [, , folder, result] = process.argv
const { VT_API_KEY: secret, LOOKS_AGAIN: looksAgain } = process.env
if (!secret) throw new Error('there is no VT_API_KEY')

async function ask(path, options = {}) {
  const answer = await fetch(SERVICE + path, { ...options, headers: { 'x-apikey': secret } })
  await rest(PAUSE_MILLISECONDS)
  if (answer.status === 404) return null
  if (!answer.ok) throw new Error(`VirusTotal answers ${answer.status} to ${path}`)
  return (await answer.json()).data
}

async function send(name, content) {
  const form = new FormData()
  form.append('file', new Blob([content]), name)
  const isDone = await finish(await ask('/files', { method: 'POST', body: form }))
  if (!isDone) throw new Error('the engines have not finished yet')
}

async function finish({ id }) {
  for (let look = 0; look < MOST_LOOKS; look += 1) {
    const analysis = await ask(`/analyses/${id}`)
    if (analysis?.attributes.status === 'completed') return true
  }
  return false
}

/** They take their time over a file they know. Until then what they said before still counts. */
async function lookAgain(checksum) {
  const isDone = await finish(await ask(`/files/${checksum}/analyse`, { method: 'POST' }))
  if (!isDone) console.log('the engines are still looking: ask again later')
}

const name = readdirSync(folder).find((file) => file.endsWith('-setup.exe'))
if (!name) throw new Error(`there is no installer in ${folder}`)
const content = readFileSync(join(folder, name))
const checksum = createHash('sha256').update(content).digest('hex')
if (!(await ask(`/files/${checksum}`))) await send(name, content)
// What an engine guessed at first may be taken back later, and is only heard when they look again.
else if (looksAgain) await lookAgain(checksum)

const { attributes } = await ask(`/files/${checksum}`)
const verdicts = Object.entries(attributes.last_analysis_results)
const asked = verdicts.filter(([, { category }]) => ANSWERS.includes(category))
const alarms = verdicts.filter(([, { category }]) => ALARMS.includes(category))
const named = alarms.map(([engine, verdict]) => `${engine} (\`${verdict.result}\`)`).join(', ')
const quiet = `${asked.length - alarms.length} of ${asked.length} engines found nothing`
const found = named ? `${quiet}<br>Flagged by ${named}` : quiet
const text = `
<!-- checks -->
${heading('checks', 'Checks')}

| | Check | Result |
|---|---|---|
| ${sign('passed')} | Update signature | Valid, proven before the release |
| ${sign(named ? 'found' : 'passed')} | [VirusTotal](${PAGE}/${checksum}) | ${found} |
| ${sign('fingerprint')} | SHA-256 of the installer | \`${checksum}\` |
`
appendFileSync(result, text)
console.log(text)
