/**
 * Whether a request comes from the maintainer. Cloudflare Access stands before the dashboard, asks
 * who somebody is and signs its answer; that is proven here again, in case it is ever switched off.
 * Without its two settings nobody is let in.
 */
const SIGNED_WITH = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }
const ANSWER = 'Cf-Access-Jwt-Assertion'

const bytesOf = (text) => {
  const plain = atob(text.replaceAll('-', '+').replaceAll('_', '/'))
  return Uint8Array.from(plain, (character) => character.charCodeAt(0))
}
const read = (part) => JSON.parse(new TextDecoder().decode(bytesOf(part)))

async function keyNamed(name, team) {
  const answer = await fetch(`${team}/cdn-cgi/access/certs`, { cf: { cacheTtl: 3600 } })
  const { keys } = await answer.json()
  const found = keys.find(({ kid }) => kid === name)
  return found && crypto.subtle.importKey('jwk', found, SIGNED_WITH, false, ['verify'])
}

export async function isOwner(request, { ACCESS_TEAM: team, ACCESS_AUDIENCE: audience }) {
  const [head, claims, sign] = (request.headers.get(ANSWER) ?? '').split('.')
  if (!team || !audience || !sign) return false
  try {
    const { alg, kid } = read(head)
    const { aud, iss, exp, nbf = 0 } = read(claims)
    const now = Date.now() / 1000
    const isForUs = iss === team && [aud].flat().includes(audience) && exp > now && nbf <= now + 60
    if (alg !== 'RS256' || !isForUs) return false
    const key = await keyNamed(kid, team)
    const signed = new TextEncoder().encode(`${head}.${claims}`)
    return Boolean(key) && (await crypto.subtle.verify(SIGNED_WITH, key, bytesOf(sign), signed))
  } catch {
    return false
  }
}
