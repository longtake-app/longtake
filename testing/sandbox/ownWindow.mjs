/** Opens the installer or the uninstaller inside the sandbox and works in its real window. */
import { execFileSync, spawn } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import { setTimeout as rest } from 'node:timers/promises'

const PORT = 18600
const LONGEST_TRIES = 160
/** Everything in a sandbox runs as administrator, and there the web view listens to policies only. */
const POLICY = 'HKLM\\SOFTWARE\\Policies\\Microsoft\\Edge\\WebView2\\AdditionalBrowserArguments'

export function openPort() {
  const words = `--remote-debugging-port=${PORT}`
  const wish = ['add', POLICY, '/v', 'longtake-setup.exe', '/t', 'REG_SZ', '/d', words, '/f']
  execFileSync('reg', wish, { stdio: 'ignore' })
}

async function findPage() {
  for (let number = 0; number < LONGEST_TRIES; number += 1) {
    const pages = await fetch(`http://127.0.0.1:${PORT}/json`)
      .then((answer) => answer.json())
      .catch(() => [])
    const page = pages.find(({ type, url }) => type === 'page' && url.includes('setup.html'))
    if (page) return page.webSocketDebuggerUrl
    await rest(250)
  }
  throw new Error('the window of the installer did not come')
}

async function connect() {
  const socket = new WebSocket(await findPage())
  await new Promise((resolve) => (socket.onopen = resolve))
  const waiting = new Map()
  let number = 0
  socket.onmessage = ({ data }) => {
    const answer = JSON.parse(data)
    waiting.get(answer.id)?.(answer.result)
  }
  return (method, params = {}) =>
    new Promise((resolve) => {
      waiting.set((number += 1), resolve)
      socket.send(JSON.stringify({ id: number, method, params }))
    })
}

export async function openWindow(program, ...words) {
  const child = spawn(program, words, { stdio: 'ignore' })
  const ended = new Promise((resolve) => child.on('exit', () => resolve('ended')))
  const ask = await connect()
  const run = async (work, ...values) => {
    const expression = `(${work})(...${JSON.stringify(values)})`
    const wish = { expression, awaitPromise: true, returnByValue: true }
    const answer = await ask('Runtime.evaluate', wish)
    const problem = answer?.exceptionDetails?.exception?.description
    if (problem) throw new Error(problem)
    return answer?.result?.value
  }
  const press = (wanted) =>
    run((name) => {
      const all = [...document.querySelectorAll('button:not(:disabled)')]
      const found = all.find((each) => each.innerText.trim().split('\n')[0] === name)
      if (!found) throw new Error(`no button "${name}": ${all.map((each) => each.innerText)}`)
      found.click()
    }, wanted)
  const untilTitle = async (wanted) => {
    for (let number = 0; number < LONGEST_TRIES * 2; number += 1) {
      const title = await run(() => [...document.querySelectorAll('h1')].at(-1)?.innerText)
      if (title === wanted) return rest(600)
      await rest(125)
    }
    throw new Error(`"${wanted}" did not come: ${await run(() => document.body.innerText)}`)
  }
  const take = async (file) => {
    const { data } = await ask('Page.captureScreenshot')
    writeFileSync(file, Buffer.from(data, 'base64'))
  }
  const close = async () => {
    void run(() => document.querySelector('header [class*=close]').click())
    const end = await Promise.race([ended, rest(20000)])
    if (end !== 'ended') throw new Error('the installer did not end with its window')
    await rest(800)
  }
  return { press, untilTitle, take, close, run }
}
