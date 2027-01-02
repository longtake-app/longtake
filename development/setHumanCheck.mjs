/**
 * Makes the check that keeps robots away from `/proofread/`, once, for the maintainer to run:
 * `node development/setHumanCheck.mjs`. Its open half goes into `website/site.json`. Its secret
 * half goes straight from Cloudflare to the website there, and is neither shown nor written here.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

import { runWrangler, setSecret } from './wrangler.mjs'

const PROJECT = join(import.meta.dirname, '..')
const SITE = join(PROJECT, 'website/site.json')
const site = JSON.parse(readFileSync(SITE, 'utf8'))
if (site.proofreading.humanCheck) throw new Error('website/site.json has one already')

const { hostname } = new URL(site.address)
const kind = ['--domain', hostname, '--mode', 'managed', '--json']
const said = runWrangler(['turnstile', 'widget', 'create', 'longtake-proofread', ...kind])
const made = JSON.parse(said.slice(said.indexOf('{')))
const { sitekey, secret } = made.result ?? made
if (!sitekey || !secret) throw new Error('Cloudflare gave no check')
setSecret('TURNSTILE_SECRET', secret)
site.proofreading.humanCheck = sitekey
writeFileSync(SITE, `${JSON.stringify(site, null, 2)}\n`)
console.log('The check is there, and the website knows both halves of it.')
