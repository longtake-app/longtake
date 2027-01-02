/**
 * Makes the check that keeps robots away from `/proofread/`, once, for the maintainer to run:
 * `node development/setHumanCheck.mjs`. Its open half goes into `website/site.json`. Its secret
 * half goes straight from Cloudflare to the website there, and is neither shown nor written here.
 */
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

const PROJECT = join(import.meta.dirname, '..')
const SITE = join(PROJECT, 'website/site.json')
const NPX = join(dirname(process.execPath), 'node_modules/npm/bin/npx-cli.js')
const site = JSON.parse(readFileSync(SITE, 'utf8'))
if (site.proofreading.humanCheck) throw new Error('website/site.json has one already')

function wrangler(wish, input) {
  const output = ['pipe', 'pipe', 'inherit']
  const options = { cwd: PROJECT, encoding: 'utf8', stdio: output, input }
  return execFileSync(process.execPath, [NPX, 'wrangler', ...wish], options)
}

const { hostname } = new URL(site.address)
const kind = ['--domain', hostname, '--mode', 'managed', '--json']
const said = wrangler(['turnstile', 'widget', 'create', 'longtake-proofread', ...kind])
const made = JSON.parse(said.slice(said.indexOf('{')))
const { sitekey, secret } = made.result ?? made
if (!sitekey || !secret) throw new Error('Cloudflare gave no check')
const settings = ['--config', 'website/wrangler.jsonc']
wrangler(['secret', 'put', 'TURNSTILE_SECRET', ...settings], `${secret}\n`)
site.proofreading.humanCheck = sitekey
writeFileSync(SITE, `${JSON.stringify(site, null, 2)}\n`)
execFileSync(process.execPath, [NPX, 'prettier', '--write', SITE], { cwd: PROJECT })
console.log('The check is there, and the website knows both halves of it.')
