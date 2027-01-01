/** mpv comes along with the program: through the real winget, in a sandbox that has the network. */
import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { env } from 'node:process'
import { setTimeout as rest } from 'node:timers/promises'

import { openWindow } from './ownWindow.mjs'

const ENGINE = join(env.ProgramFiles, 'MPV Player/mpv.exe')
const DOWNLOADS = join(env.TEMP, 'WinGet')
const LONGEST_MILLISECONDS = 150000

/** A new Windows brings winget with it, the sandbox does not. */
export function bringWinget(folder) {
  const words = [
    "$ErrorActionPreference = 'Stop'",
    `Get-ChildItem '${folder}/dependencies/x64' | ForEach-Object { Add-AppxPackage $_.FullName }`,
    `Add-AppxPackage (Get-ChildItem '${folder}/*.msixbundle').FullName`,
    '(Get-Command winget).Source; winget --version',
  ]
  return execFileSync('powershell', ['-NoProfile', '-Command', words.join('; ')], {
    encoding: 'utf8',
  })
}

const downloads = () =>
  (existsSync(DOWNLOADS) ? readdirSync(DOWNLOADS) : []).filter((name) => name.includes('mpv'))

/**
 * With the network there, Smart App Control of the sandbox asks Microsoft and refuses an installer
 * without a certificate. Here it is switched off, as on a PC that has it off: only the sandbox
 * changes, and that is forgotten when it closes. Somebody who has it on cannot start the installer.
 */
export function switchOffAppControl() {
  const place = 'HKLM\\SYSTEM\\CurrentControlSet\\Control\\CI\\Policy'
  const wish = ['/v', 'VerifiedAndReputablePolicyState', '/t', 'REG_DWORD', '/d', '0', '/f']
  execFileSync('reg', ['add', place, ...wish], { stdio: 'ignore' })
  return execFileSync('CiTool.exe', ['--refresh', '--json'], { encoding: 'utf8' })
}

/** What the window says while it works, until `isOver` or the last page. */
async function follow(window, isOver) {
  const said = []
  const ends = Date.now() + LONGEST_MILLISECONDS
  while (Date.now() < ends) {
    const [stage, text] = await window.run(() => [
      document.querySelector('main').dataset.stage,
      document.querySelector('section:last-of-type').innerText.replaceAll('\n', ' '),
    ])
    if (said.at(-1) !== text) said.push(text)
    if (stage === 'end' || isOver(text)) return said
    await rest(40)
  }
  throw new Error(`it did not come to an end: ${said.slice(-3)}`)
}

export function engineTrials({ setup, words, picture, tell, nothingLeft, takeOut }) {
  async function begin() {
    const window = await openWindow(setup)
    await window.untilTitle(words('fresh.title'))
    const page = await window.run(() => document.querySelector('section').innerText)
    assert.ok(page.includes(words('engine.title')), `mpv is offered: ${page}`)
    await window.take(picture('engine-asked'))
    await window.press(words('fresh.main'))
    return window
  }

  async function cancelAt(name, word) {
    const window = await begin()
    const said = await follow(window, (text) => text.includes(words(word)))
    assert.ok(said.at(-1).includes(words(word)), `it came to that: ${said.at(-1)}`)
    await rest(400)
    await window.press(words('work.cancel'))
    await window.untilTitle(words('end.cancelled.title'))
    await window.close()
    assert.ok(!existsSync(ENGINE), 'mpv is not there')
    assert.deepEqual(downloads(), [], 'nothing of the download is left')
    nothingLeft(name)
  }

  return {
    /** The same words as the program gives to winget, with everything that winget answers. */
    async 'winget by hand'() {
      const read = (file) => JSON.parse(readFileSync(new URL(file, import.meta.url), 'utf8'))
      const { package: name, addArguments } = read('engine.json').updates
      const wish = addArguments.map((each) => each.replace('{package}', name))
      const { status, stdout, stderr } = spawnSync('winget', wish, {
        encoding: 'utf8',
        shell: true,
      })
      tell(`winget ${wish.join(' ')}\nended with ${status}\n${stdout.slice(-1800)}\n${stderr}`)
      const logs = join(env.LOCALAPPDATA, 'Packages/Microsoft.DesktopAppInstaller_8wekyb3d8bbwe')
      const folder = join(logs, 'LocalState/DiagOutputDir')
      const newest = existsSync(folder) ? readdirSync(folder).sort().at(-1) : null
      if (newest) tell(readFileSync(join(folder, newest), 'utf8').slice(-2500))
      assert.equal(status, 0)
      assert.ok(existsSync(ENGINE), 'mpv is where the program looks for it')
    },
    'mpv is cancelled while it is fetched': () => cancelAt('fetching', 'work.engineFetching'),
    'mpv is cancelled while it is put in': () => cancelAt('putting in', 'work.engineAdding'),
    async 'mpv is put in with the program'() {
      const window = await begin()
      const said = await follow(window, () => false)
      const numbers = said.map((text) => parseInt(text, 10)).filter((each) => each >= 0)
      const isRising = numbers.every((each, place) => place === 0 || each >= numbers[place - 1])
      const fetching = said.filter((text) => / MB/.test(text))
      tell(`said: ${[...new Set(fetching.filter((_, place) => place % 12 === 0))].join(' | ')}`)
      assert.ok(isRising, `the number only rises: ${numbers}`)
      assert.ok(fetching.length > 5, `it shows how much is there: ${said.join(' | ')}`)
      await window.untilTitle(words('end.install.title'))
      await window.take(picture('engine-done'))
      await window.close()
      assert.ok(existsSync(ENGINE), 'mpv is there')
      tell(execFileSync(ENGINE.replace('.exe', '.com'), ['--version'], { encoding: 'utf8' }))
      await takeOut()
      assert.ok(existsSync(ENGINE), 'mpv is a program of its own and stays')
      nothingLeft('taking out the program')
    },
  }
}
