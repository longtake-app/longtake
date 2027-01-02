/**
 * Asks Cloudflare once whether this is a person, when the first answer is sent and not before. What
 * comes back is a pass for a while, which lives in this page only.
 */
const CHECK = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
const KEPT_AS = 'longtake-voter'
const LONGEST_ANSWER = 20_000
const HERE = ['127.0.0.1', 'localhost']

function voter() {
  const held = localStorage.getItem(KEPT_AS) ?? crypto.randomUUID()
  localStorage.setItem(KEPT_AS, held)
  return held
}

function loadCheck() {
  if (globalThis.turnstile) return Promise.resolve()
  return new Promise((resolve, reject) => {
    const script = document.createElement('script')
    Object.assign(script, { onload: resolve, onerror: reject })
    script.setAttribute('src', CHECK)
    document.head.append(script)
  })
}

/** Most people see nothing of it; whoever is asked something finds it in `place`. */
async function askForToken(place) {
  await loadCheck()
  const sitekey = HERE.includes(location.hostname) ? place.dataset.keyHere : place.dataset.key
  return new Promise((resolve, reject) => {
    const number = globalThis.turnstile.render(place, {
      sitekey,
      appearance: 'interaction-only',
      language: document.documentElement.lang,
      callback(token) {
        resolve(token)
        setTimeout(() => globalThis.turnstile.remove(number))
      },
      'error-callback': () => reject(new Error('person')),
    })
  })
}

export async function post(place, content, headers = {}) {
  const answer = await fetch(place, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(content),
    signal: AbortSignal.timeout(LONGEST_ANSWER),
  })
  const body = await answer.json().catch(() => ({}))
  if (!answer.ok) throw new Error(body.problem ?? 'failed')
  return body
}

export function createPass(place, address) {
  let asked = null
  const ask = async () => {
    const { pass, minutes } = await post(`${address}/start`, {
      token: await askForToken(place),
      voter: voter(),
    })
    setTimeout(() => (asked = null), (minutes - 1) * 60_000)
    return pass
  }
  return {
    get() {
      asked ??= ask().catch((problem) => {
        asked = null
        throw problem
      })
      return asked
    },
    forget: () => (asked = null),
  }
}
