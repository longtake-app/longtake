/**
 * Whoever has shown once that they are a person gets a pass for a while, so that they are not asked
 * at every text. It holds the number of the voter and its end, and is signed; nothing is kept here.
 */
const CHECKS_AT = 'https://challenges.cloudflare.com/turnstile/v0/siteverify'
const SIGNED_WITH = { name: 'HMAC', hash: 'SHA-256' }
const VOTER = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/
const bytesOf = (text) => new TextEncoder().encode(text)

const keyOf = (secret) =>
  crypto.subtle.importKey('raw', bytesOf(`pass ${secret}`), SIGNED_WITH, false, ['sign', 'verify'])
const written = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes)))
const read = (text) => Uint8Array.from(atob(text), (character) => character.charCodeAt(0))

export async function isPerson(token, secret) {
  const body = JSON.stringify({ secret, response: token })
  const headers = { 'Content-Type': 'application/json' }
  const answer = await fetch(CHECKS_AT, { method: 'POST', headers, body })
  return answer.ok && (await answer.json()).success === true
}

export const isVoter = (voter) => typeof voter === 'string' && VOTER.test(voter)

export async function makePass(voter, minutes, secret) {
  const held = `${voter}.${Date.now() + minutes * 60_000}`
  const sign = await crypto.subtle.sign('HMAC', await keyOf(secret), bytesOf(held))
  return `${held}.${written(sign)}`
}

/** The voter of a pass that is ours and not over yet. */
export async function voterOf(pass, secret) {
  const [voter, until, sign] = (pass ?? '').split('.')
  if (!isVoter(voter) || !sign || !(Number(until) > Date.now())) return null
  try {
    const held = bytesOf(`${voter}.${until}`)
    const isOurs = await crypto.subtle.verify('HMAC', await keyOf(secret), read(sign), held)
    return isOurs ? voter : null
  } catch {
    return null
  }
}
