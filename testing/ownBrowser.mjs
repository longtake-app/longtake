/** A Chrome of its own without a window: nobody's pointer, keyboard or sign-in is touched. */
import { spawn } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as rest } from 'node:timers/promises'

const CHROME = join(process.env.ProgramFiles, 'Google/Chrome/Application/chrome.exe')

async function pageAddress(port, tries = 40) {
  for (let number = 1; ; number += 1) {
    await rest(250)
    const pages = await fetch(`http://127.0.0.1:${port}/json`)
      .then((answer) => answer.json())
      .catch(() => [])
    const page = pages.find(({ type }) => type === 'page')
    if (page) return page.webSocketDebuggerUrl
    if (number === tries) throw new Error('Chrome does not answer')
  }
}

/** Runs something in a page that is shut into a frame, which is a page of its own for Chrome. */
async function runInFrame(port, part, work, ...values) {
  const pages = await (await fetch(`http://127.0.0.1:${port}/json`)).json()
  const frame = pages.find(({ type, url }) => type === 'iframe' && url.includes(part))
  if (!frame) throw new Error(`there is no frame of ${part}`)
  const socket = new WebSocket(frame.webSocketDebuggerUrl)
  await new Promise((resolve) => (socket.onopen = resolve))
  const expression = `(${work})(...${JSON.stringify(values)})`
  const answer = new Promise((resolve) => (socket.onmessage = ({ data }) => resolve(data)))
  const params = { expression, returnByValue: true, userGesture: true }
  socket.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params }))
  const { result } = JSON.parse(await answer)
  socket.close()
  if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description)
  return result.result.value
}

/** The last helper of Chrome lets go of its files a moment after Chrome itself has ended. */
async function removeFolder(folder, tries = 40) {
  for (let number = 1; ; number += 1) {
    try {
      return rmSync(folder, { recursive: true, force: true })
    } catch (problem) {
      if (number === tries) throw problem
      await rest(250)
    }
  }
}

export async function openBrowser(port = 18233, wishes = []) {
  const profile = mkdtempSync(join(tmpdir(), 'longtake-browser-'))
  const places = [`--user-data-dir=${profile}`, `--remote-debugging-port=${port}`]
  const chrome = spawn(CHROME, [
    '--headless=new',
    '--mute-audio',
    '--no-first-run',
    ...wishes,
    ...places,
    'about:blank',
  ])
  const socket = new WebSocket(await pageAddress(port))
  await new Promise((resolve) => (socket.onopen = resolve))
  const waiting = new Map()
  /** What went wrong in the page: an error of its code, or a file that is not there. */
  const problems = []
  /** Who wants to know of something that Chrome tells by itself. */
  const hearing = new Map()
  let number = 0
  socket.onmessage = ({ data }) => {
    const { id, result, method, params } = JSON.parse(data)
    waiting.get(id)?.(result)
    hearing.get(method)?.(params)
    if (method === 'Runtime.exceptionThrown') {
      const { text, exception } = params.exceptionDetails
      problems.push(exception?.description ?? text)
    }
    if (method === 'Network.responseReceived' && params.response.status >= 400) {
      problems.push(`${params.response.status} ${params.response.url}`)
    }
  }
  const ask = (method, params = {}) =>
    new Promise((resolve) => {
      waiting.set(++number, resolve)
      socket.send(JSON.stringify({ id: number, method, params }))
    })
  await Promise.all(['Runtime.enable', 'Network.enable', 'Page.enable'].map((name) => ask(name)))
  // The website counts visitors, and a test is none.
  await ask('Network.setBlockedURLs', { urls: ['*://longtakeplayer.com/api/presses'] })

  async function run(work, ...values) {
    const expression = `(${work})(...${JSON.stringify(values)})`
    const wish = { expression, awaitPromise: true, returnByValue: true, userGesture: true }
    const { result, exceptionDetails } = await ask('Runtime.evaluate', wish)
    if (exceptionDetails) throw new Error(exceptionDetails.exception?.description)
    return result.value
  }
  return {
    ask,
    run,
    rest,
    problems,
    hear: (method, listener) => hearing.set(method, listener),
    runInFrame: (...wishes) => runInFrame(port, ...wishes),
    size: (width, height) =>
      ask('Emulation.setDeviceMetricsOverride', {
        width,
        height,
        deviceScaleFactor: 1,
        mobile: false,
      }),
    async open(address, milliseconds = 2500) {
      await ask('Page.navigate', { url: address })
      await rest(milliseconds)
    },
    /** As a pointer would, so that it also reaches what lies in a frame. */
    async press(x, y) {
      const wish = { x, y, button: 'left', clickCount: 1 }
      await ask('Input.dispatchMouseEvent', { type: 'mousePressed', ...wish })
      await ask('Input.dispatchMouseEvent', { type: 'mouseReleased', ...wish })
    },
    async picture(file) {
      const { data } = await ask('Page.captureScreenshot')
      writeFileSync(file, Buffer.from(data, 'base64'))
    },
    async close() {
      const gone = new Promise((resolve) => chrome.once('exit', resolve))
      // Asked to close, it ends its helpers too. Killed, they would hold the folder a while longer.
      void ask('Browser.close')
      await gone
      await removeFolder(profile)
    },
  }
}
