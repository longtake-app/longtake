/**
 * Runs inside Windows Sandbox (`testing/sandbox/run.ps1` starts it): puts the program in, mends,
 * renews, cancels and takes it out through the real window, and looks what is left on the PC.
 */
import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import {
  appendFileSync,
  rmSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { join } from 'node:path'
import { env } from 'node:process'
import { setTimeout as rest } from 'node:timers/promises'

import { edgeTrials } from './edgeTrials.mjs'
import { phoneTrials } from './phoneTrials.mjs'
import { storeTrials } from './storeTrials.mjs'
import { bringWinget, engineTrials, switchOffAppControl } from './engineTrials.mjs'
import { openPort, openWindow } from './ownWindow.mjs'
import { updateTrials } from './updateTrials.mjs'
import { wingetTrials } from './wingetTrials.mjs'

const [, , given, results, version, before, only] = process.argv
const ENTRY = 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\Longtake'
const PLACE = join(env.LOCALAPPDATA, 'Longtake')
const LINK = join(env.USERPROFILE, 'Desktop/Longtake.lnk')
const setupOf = (number) => join(given, `Longtake_${number}_x64-setup.exe`)
const english = JSON.parse(readFileSync(join(given, 'en.json'), 'utf8'))
const words = (name) => english[name].replace('{version}', version).replace('{installed}', before)
const tell = (text) => appendFileSync(join(results, 'result.txt'), `${text}\n`)
const picture = (name) => join(results, `${name}.png`)

const isCopy = (place) => place.includes('~nsu')

function query(place, ...more) {
  try {
    return execFileSync('reg', ['query', place, ...more], { encoding: 'utf8', stdio: 'pipe' })
  } catch {
    return ''
  }
}
const installed = () => query(ENTRY, '/v', 'DisplayVersion').match(/REG_SZ\s+(\S+)/)?.[1] ?? null
const sumOf = (file) => createHash('sha256').update(readFileSync(file)).digest('hex')

/** Everything of ours that could be left: files, links and keys. */
function traces() {
  const programs = join(env.APPDATA, 'Microsoft/Windows/Start Menu/Programs')
  const places = [env.LOCALAPPDATA, env.APPDATA, env.TEMP, join(LINK, '..'), programs]
  const isOurs = (name) => /longtake|^ns[a-z0-9]+\.tmp$|^~ns/i.test(name)
  const files = places.flatMap((place) =>
    (existsSync(place) ? readdirSync(place) : []).filter(isOurs).map((name) => join(place, name)),
  )
  const keys = ['HKCU\\Software\\Longtake', 'HKCU\\Software\\Classes\\Longtake.Film', ENTRY]
  const known = query('HKCU\\Software\\RegisteredApplications').includes('Longtake')
  return [...files, ...keys.filter((each) => query(each)), ...(known ? ['a known program'] : [])]
}
/** The uninstaller runs in a copy of itself, which Windows clears away at its next start. */
function nothingLeft(name) {
  const [copies, others] = [traces().filter(isCopy), traces().filter((each) => !isCopy(each))]
  assert.deepEqual(others, [], `${name} leaves nothing`)
  assert.ok(copies.length <= 1, `${name} leaves one copy at most: ${copies}`)
  for (const each of copies) rmSync(each, { recursive: true, force: true })
}

async function quietly(program, ...more) {
  execFileSync(program, ['/S', ...more])
  await rest(2500)
}

async function through(program, first, press, last, name) {
  const window = await openWindow(program)
  await window.untilTitle(words(first))
  if (name) await window.take(picture(`${name}-asked`))
  await window.press(words(press))
  await window.untilTitle(words(last))
  if (name) await window.take(picture(`${name}-done`))
  await window.close()
}

async function cancelled(program, first, press, milliseconds, last) {
  const window = await openWindow(program)
  await window.untilTitle(words(first))
  await window.press(words(press))
  await rest(milliseconds)
  await window.press(words('work.cancel'))
  await window.untilTitle(words(last))
  await window.close()
}

const takeOut = (folder = PLACE) =>
  through(
    join(folder, 'uninstall.exe'),
    'uninstall.title',
    'uninstall.main',
    'end.uninstall.title',
    'uninstall',
  )

const trials = {
  async 'put in, mended and taken out'() {
    const setup = setupOf(version)
    await through(setup, 'fresh.title', 'fresh.main', 'end.withoutEngine.title', 'fresh')
    assert.equal(installed(), version)
    assert.ok(existsSync(join(PLACE, 'longtake.exe')) && existsSync(LINK))
    const shader = join(PLACE, 'shaders/frosted-panel.glsl')
    writeFileSync(shader, 'broken')
    await through(setup, 'same.title', 'same.repair', 'end.repair.title', 'same')
    assert.ok(statSync(shader).size > 100, 'the broken file is whole again')
    await takeOut()
    nothingLeft('taking it out')
  },
  async 'cancelled in the middle'() {
    await cancelled(setupOf(version), 'fresh.title', 'fresh.main', 700, 'end.cancelled.title')
    assert.equal(installed(), null)
    assert.deepEqual(traces(), [], 'not even a copy of the uninstaller is left')
    nothingLeft('cancelling')
  },
  async 'an update that is cancelled, and one that is not'() {
    await quietly(setupOf(before))
    const program = join(PLACE, 'longtake.exe')
    const old = sumOf(program)
    await cancelled(setupOf(version), 'older.title', 'older.main', 1100, 'end.kept.title')
    assert.equal(installed(), before)
    assert.equal(sumOf(program), old, 'the old program is there as it was')
    await through(setupOf(version), 'older.title', 'older.main', 'end.update.title', 'older')
    assert.equal(installed(), version)
    assert.notEqual(sumOf(program), old)
    await takeOut()
    nothingLeft('taking out an updated one')
  },
  async 'films in the same folder stay'() {
    const films = join(env.USERPROFILE, 'Videos/Films')
    mkdirSync(join(films, 'extensions'), { recursive: true })
    writeFileSync(join(films, 'Film.mkv'), 'film')
    writeFileSync(join(films, 'extensions/mine.txt'), 'mine')
    await quietly(setupOf(version), `/D=${films}`)
    assert.ok(existsSync(join(films, 'longtake.exe')))
    await takeOut(films)
    assert.ok(existsSync(join(films, 'Film.mkv')) && existsSync(join(films, 'extensions/mine.txt')))
    assert.ok(!existsSync(join(films, 'longtake.exe')))
    nothingLeft('taking it out from between films')
  },
  async 'the program is open while it is mended'() {
    await quietly(setupOf(version))
    const player = spawn(join(PLACE, 'longtake.exe'), { stdio: 'ignore' })
    const ended = new Promise((resolve) => player.on('exit', () => resolve('ended')))
    await rest(5000)
    const window = await openWindow(setupOf(version))
    await window.untilTitle(words('same.title'))
    await window.press(words('same.repair'))
    await window.untilTitle(words('running.title'))
    await window.take(picture('running'))
    assert.equal(player.exitCode, null, 'nobody allowed to close it yet')
    await window.press(words('running.main'))
    await window.untilTitle(words('end.repair.title'))
    assert.equal(await Promise.race([ended, rest(3000)]), 'ended')
    await window.close()
    await quietly(join(PLACE, 'uninstall.exe'), '/DELETEAPPDATA')
    nothingLeft('an open one')
  },
  async 'without a window, as updates and winget do it'() {
    await quietly(setupOf(version))
    assert.equal(installed(), version)
    // winget and others read from here how it goes without a window.
    const wish = query(ENTRY, '/v', 'QuietUninstallString')
      .match(/REG_SZ\s+(.+)/)?.[1]
      .trim()
    assert.equal(wish, `"${join(PLACE, 'uninstall.exe')}" /S`)
    execFileSync(wish, { shell: true, timeout: 30000 })
    await rest(2500)
    nothingLeft('the quiet way')
  },
}

/** What the screen shows and what runs, for somebody who cannot look into the sandbox. */
function lookAround(name) {
  const file = picture(`failed ${name}`)
  const words = [
    'Add-Type -AssemblyName System.Windows.Forms, System.Drawing',
    '$size = [Windows.Forms.SystemInformation]::VirtualScreen',
    '$picture = New-Object Drawing.Bitmap $size.Width, $size.Height',
    '[Drawing.Graphics]::FromImage($picture).CopyFromScreen(0, 0, 0, 0, $picture.Size)',
    `$picture.Save('${file}')`,
    "Get-CimInstance Win32_Process | Where-Object Name -match 'longtake|webview' |",
    '  ForEach-Object { $_.CommandLine.Substring(0, [Math]::Min(420, $_.CommandLine.Length)) }',
    'Get-NetTCPConnection -State Listen | ForEach-Object LocalPort | Sort-Object -Unique',
    `try { & '${setupOf(version)}' /S } catch { "starting it by hand: $_" }`,
    "$policy = 'HKLM:\\SYSTEM\\CurrentControlSet\\Control\\CI\\Policy'",
    '"Smart App Control: $((Get-ItemProperty $policy).VerifiedAndReputablePolicyState)"',
    "Get-WinEvent 'Microsoft-Windows-CodeIntegrity/Operational' -MaxEvents 4 |",
    "  ForEach-Object { '{0} {1}' -f $_.Id, $_.Message }",
  ]
  tell(
    execFileSync('powershell', ['-NoProfile', '-Command', words.join('\n')], { encoding: 'utf8' }),
  )
}

/** One that hangs holds the lock, and the next would only show it and end. */
async function endInstallers() {
  const names = [`Longtake_${version}_x64-setup.exe`, 'longtake-setup.exe', 'Un_A.exe']
  for (const each of names) {
    try {
      execFileSync('taskkill', ['/F', '/T', '/IM', each], { stdio: 'ignore' })
    } catch {
      tell(`${each} was not there`)
    }
  }
  await rest(1500)
}

tell(`app control: ${switchOffAppControl()}`)
const WINGET = 'C:/Winget'
if (existsSync(WINGET)) {
  tell(`winget: ${bringWinget(WINGET)}`)
  const help = { setup: setupOf(version), words, picture, tell, nothingLeft, takeOut }
  for (const name of Object.keys(trials)) delete trials[name]
  Object.assign(trials, engineTrials(help))
  const entry = join(given, 'winget-entry')
  if (existsSync(entry)) {
    for (const name of Object.keys(trials)) delete trials[name]
    const name = 'Longtake'
    Object.assign(trials, wingetTrials({ entry, name, version, installed, nothingLeft, tell }))
  }
}
if (existsSync(join(given, 'program.json'))) {
  for (const name of Object.keys(trials)) delete trials[name]
  Object.assign(
    trials,
    updateTrials({ given, version, before, place: PLACE, installed, quietly, picture }),
  )
}
if (existsSync(join(given, 'longtake.exe'))) {
  for (const name of Object.keys(trials)) delete trials[name]
  const help = { given, results, before, place: PLACE, quietly, tell, picture }
  const hasFilm = existsSync(join(given, 'film.mkv'))
  Object.assign(trials, hasFilm ? phoneTrials(help) : edgeTrials(help))
}
if (existsSync(join(given, 'store'))) {
  tell(`app control: ${switchOffAppControl()}`)
  for (const name of Object.keys(trials)) delete trials[name]
  const { identity } = JSON.parse(readFileSync(join(given, 'store.json'), 'utf8'))
  Object.assign(
    trials,
    storeTrials({ given, identity, tell, picture, hasWinget: existsSync(WINGET) }),
  )
}
const wanted = Object.entries(trials).filter(([name]) => !only || name.includes(only))
openPort()
tell(`begin, with ${traces().length} traces`)
let failures = 0
for (const [name, trial] of wanted) {
  try {
    await trial()
    tell(`passed: ${name}`)
  } catch (problem) {
    failures += 1
    tell(`FAILED: ${name}\n${problem.stack}\nleft: ${traces().join(', ')}`)
    lookAround(name)
    await endInstallers()
  }
}
tell(`end, ${failures} failures`)
