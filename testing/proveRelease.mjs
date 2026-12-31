/**
 * Proves a release as an installed copy does: `node testing/proveRelease.mjs <folder>`, where the
 * folder holds the installer and `update.json` as they were published.
 */
import assert from 'node:assert/strict'
import { createHash, createPublicKey, verify } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { basename, join } from 'node:path'

const PROJECT = join(import.meta.dirname, '..')
/** What stands before the 32 bytes of an Ed25519 key in the form that Node reads. */
const KEY_FORM = Buffer.from('302a300506032b6570032100', 'hex')
const COMMENT_MARK = 'trusted comment: '
const readData = (file) => JSON.parse(readFileSync(file, 'utf8'))
const linesOf = (text) => Buffer.from(text, 'base64').toString('utf8').split('\n')

const [, , folder] = process.argv
const { publicKey } = readData(join(PROJECT, 'config/program-update.json'))
const { version, address, signature } = readData(join(folder, 'update.json'))
const installer = readFileSync(join(folder, basename(address)))

const known = Buffer.from(linesOf(publicKey)[1], 'base64')
const [, signed, comment, whole] = linesOf(signature)
const seal = Buffer.from(signed, 'base64')
const key = createPublicKey({
  key: Buffer.concat([KEY_FORM, known.subarray(10)]),
  format: 'der',
  type: 'spki',
})
assert.equal(seal.subarray(0, 2).toString(), 'ED', 'the form of the signature')
assert.deepEqual(seal.subarray(2, 10), known.subarray(2, 10), 'the number of the key')
const isTrue = (content) =>
  verify(null, createHash('blake2b512').update(content).digest(), key, seal.subarray(10))
assert.ok(isTrue(installer), 'the signature belongs to the installer')
const changed = Buffer.from(installer)
changed[changed.length - 1] ^= 1
assert.ok(!isTrue(changed), 'an installer with one changed bit is refused')

assert.ok(comment.startsWith(COMMENT_MARK))
const trusted = Buffer.from(comment.slice(COMMENT_MARK.length))
const everything = Buffer.concat([seal.subarray(10), trusted])
assert.ok(verify(null, everything, key, Buffer.from(whole, 'base64')), 'the comment is signed too')
assert.ok(comment.includes(`_${version}_`), 'the signed name holds the version')
console.log(`passed: ${basename(address)} is ours and is ${version}`)
console.log(`SHA-256 ${createHash('sha256').update(installer).digest('hex')}`)
console.log(`its address: ${address}`)
