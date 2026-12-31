/** Speaks with the page of the program that `runQuietly.ps1` opened. */
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'
import { setTimeout as rest } from 'node:timers/promises'

const DEBUGGING = 'http://127.0.0.1:18211/json'
const [, , windowHandle] = process.argv

/** The first start on a new folder takes the web view a little longer. */
async function firstAnswer(tries = 40) {
  for (let number = 1; ; number += 1) {
    try {
      return await (await fetch(DEBUGGING)).json()
    } catch (problem) {
      if (number === tries) throw problem
      await rest(250)
    }
  }
}

export async function connect() {
  const pages = await firstAnswer()
  const page = pages.find((each) => each.type === 'page')
  const socket = new WebSocket(page.webSocketDebuggerUrl)
  await new Promise((resolve) => (socket.onopen = resolve))
  const waiting = new Map()
  let number = 0
  socket.onmessage = ({ data }) => {
    const message = JSON.parse(data)
    waiting.get(message.id)?.(message)
  }
  const ask = (method, values = {}) =>
    new Promise((resolve) => {
      waiting.set(++number, resolve)
      socket.send(JSON.stringify({ id: number, method, params: values }))
    })
  /** Runs a function in the page and gives back what it returns. */
  async function run(work, ...values) {
    const expression = `(${work})(...${JSON.stringify(values)})`
    const { result } = await ask('Runtime.evaluate', {
      expression,
      awaitPromise: true,
      returnByValue: true,
    })
    if (result.exceptionDetails) throw new Error(JSON.stringify(result.exceptionDetails.exception))
    return result.result.value
  }
  return { ask, run, rest, close: () => socket.close() }
}

export function capture(name) {
  const file = join(import.meta.dirname, 'work', `${name}.png`)
  const script = join(import.meta.dirname, 'capture.ps1')
  execFileSync('powershell', ['-NoProfile', '-File', script, windowHandle, file])
}
