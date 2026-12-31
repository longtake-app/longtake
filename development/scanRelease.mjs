/**
 * Has the installer in a folder looked at by the engines of VirusTotal, and writes down what they say:
 * `node development/scanRelease.mjs <folder> <file for the result>`. The key comes from `VT_API_KEY`.
 * What is sent there is shared with the makers of these engines, so it is only for a release.
 */
import { createHash } from 'node:crypto'
import { appendFileSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { setTimeout as rest } from 'node:timers/promises'

const SERVICE = 'https://www.virustotal.com/api/v3'
const PAGE = 'https://www.virustotal.com/gui/file'
/** A free key may ask four times a minute. */
const PAUSE_MILLISECONDS = 16_000
const MOST_LOOKS = 60
const ALARMS = ['malicious', 'suspicious']
const ANSWERS = [...ALARMS, 'undetected', 'harmless']

const [, , folder, result] = process.argv
const { VT_API_KEY: secret } = process.env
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
  const { id } = await ask('/files', { method: 'POST', body: form })
  for (let look = 0; look < MOST_LOOKS; look += 1) {
    const analysis = await ask(`/analyses/${id}`)
    if (analysis?.attributes.status === 'completed') return
  }
  throw new Error('the engines have not finished yet')
}

const name = readdirSync(folder).find((file) => file.endsWith('-setup.exe'))
if (!name) throw new Error(`there is no installer in ${folder}`)
const content = readFileSync(join(folder, name))
const checksum = createHash('sha256').update(content).digest('hex')
if (!(await ask(`/files/${checksum}`))) await send(name, content)

const { attributes } = await ask(`/files/${checksum}`)
const verdicts = Object.entries(attributes.last_analysis_results)
const asked = verdicts.filter(([, { category }]) => ANSWERS.includes(category))
const alarms = verdicts.filter(([, { category }]) => ALARMS.includes(category))
const named = alarms.map(([engine, verdict]) => `${engine} (${verdict.result})`).join(', ')
const objections = named && `: ${named}`
const text = `
## Checks

- SHA-256 of the installer: \`${checksum}\`
- [VirusTotal](${PAGE}/${checksum}): ${alarms.length} of ${asked.length} engines object${objections}
`
appendFileSync(result, text)
console.log(text)
