/**
 * The program as a package of the Microsoft Store: it starts, an mpv from outside plays a film in it
 * and reads what the program has written, and Windows offers it for films. The package is taken in
 * from its folder, for which no signature is needed.
 */
import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { env } from 'node:process'
import { setTimeout as rest } from 'node:timers/promises'

import { connect, openPort } from './ownWindow.mjs'

const PROGRAM = 'longtake.exe'
const PAGE = 'tauri.localhost'
const ENGINE = 'C:\\Program Files\\mpv'
const DEVELOPER = 'HKLM\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\AppModelUnlock'
const LONGEST_MILLISECONDS = 30000
const OWN_SKIP_SECONDS = 15
const CONTROL = 'Trial control'
const EFFECT = {
  identifier: 'example.trial',
  version: '1.0.0',
  kind: 'effect',
  name: { en: 'Trial red' },
  description: { en: 'Makes everything red. For testing only.' },
  author: 'Longtake',
  icon: 'flame',
  permissions: [],
  files: ['trial.glsl'],
}
const SHADER = `//!HOOK MAIN
//!BIND HOOKED
//!DESC ${EFFECT.name.en}
vec4 hook() { return HOOKED_texOff(0) * vec4(1.0, 0.2, 0.2, 1.0); }
`

const shell = (command) =>
  execFileSync('powershell', ['-NoProfile', '-Command', command], { encoding: 'utf8' }).trim()

const isRunning = () =>
  execFileSync('tasklist', ['/FI', `IMAGENAME eq ${PROGRAM}`], { encoding: 'utf8' }).includes(
    PROGRAM,
  )

async function until(what, isTrue) {
  const ends = Date.now() + LONGEST_MILLISECONDS
  let last = null
  while (Date.now() < ends) {
    try {
      if (await isTrue()) return
    } catch (problem) {
      last = problem
    }
    await rest(300)
  }
  throw new Error(`never happened: ${what}. ${last?.message ?? ''}`)
}

export function storeTrials({ given, identity, tell, picture, hasWinget }) {
  const folder = 'C:\\StoreContent'
  let page
  let family
  const open = () =>
    spawn('explorer.exe', [`shell:AppsFolder\\${family}!Longtake`], { stdio: 'ignore' })
  const invoke = (command, values) =>
    page.run((...wish) => window.__TAURI_INTERNALS__.invoke(...wish), command, values)
  const engine = (...command) => invoke('engine_command', { command })

  return {
    async 'the package is taken in and starts'() {
      cpSync(join(given, 'store'), folder, { recursive: true })
      mkdirSync(ENGINE, { recursive: true })
      cpSync(join(given, 'mpv.exe'), join(ENGINE, 'mpv.exe'))
      const allow = ['/v', 'AllowDevelopmentWithoutDevLicense', '/t', 'REG_DWORD', '/d', '1', '/f']
      execFileSync('reg', ['add', DEVELOPER, ...allow], { stdio: 'ignore' })
      shell(`Add-AppxPackage -Register ${folder}\\AppxManifest.xml`)
      family = shell(`(Get-AppxPackage ${identity}).PackageFamilyName`)
      assert.ok(family, 'Windows knows the package')
      openPort(PROGRAM)
      open()
      page = await connect(PAGE)
      await rest(2500)
      await page.take(picture('store-start'))
      const facts = await invoke('program_facts')
      tell(`facts: ${JSON.stringify(facts).slice(0, 300)}`)
      assert.equal(facts.renewsItself, false, 'the Store renews it, not the program itself')
      assert.ok(facts.engine, 'it finds mpv')
    },
    async 'it takes extensions from the reviewed store only'() {
      assert.equal((await invoke('program_facts')).isFromStore, true)
      const wish = { address: 'https://github.com/longtake-app/extensions', file: null }
      const answer = await invoke('github_fetch', wish).catch(String)
      assert.match(String(answer), /reviewed extensions only/)
    },
    async 'an mpv from outside plays in it'() {
      await invoke('play_files', { files: [join(given, 'film.mkv')] })
      await until('the film moves', async () => (await engine('get_property', 'time-pos')) > 1)
      const where = `Get-Process mpv, longtake | ForEach-Object { "$($_.Name) $($_.Path)" }`
      tell(shell(where).replaceAll('\r\n', ' | '))
      await page.take(picture('store-film'))
    },
    async 'mpv reads an effect that the program has put in'() {
      const source = join(env.TEMP, 'trial-effect')
      mkdirSync(source, { recursive: true })
      writeFileSync(join(source, 'extension.json'), JSON.stringify(EFFECT))
      writeFileSync(join(source, EFFECT.files[0]), SHADER)
      await invoke('extension_install', { source })
      await invoke('extension_set_enabled', { identifier: EFFECT.identifier, isEnabled: true })
      const listed = await invoke('extensions_list')
      tell(`it lies in ${listed.find((each) => each.identifier === EFFECT.identifier)?.folder}`)
      // Whether mpv says at all which effects it draws with: this one lies where everybody sees it.
      const control = join(env.TEMP, 'control.glsl')
      writeFileSync(control, SHADER.replace(EFFECT.name.en, CONTROL))
      const real = '"$env:APPDATA\\io.github.longtake.player"'
      const own = '"$env:LOCALAPPDATA\\Packages\\*Longtake*\\LocalCache\\Roaming\\*"'
      tell(`seen from outside: ${shell(`(Test-Path ${real}), (Test-Path ${own}) -join ' and '`)}`)
      await invoke('stop_playing')
      await rest(1000)
      await invoke('play_files', { files: [join(given, 'film.mkv')] })
      await until('the film moves', async () => (await engine('get_property', 'time-pos')) > 0)
      await engine('change-list', 'glsl-shaders', 'append', control)
      const isSeen = async () => JSON.stringify(await engine('get_property', 'vo-passes'))
      tell(`shaders: ${JSON.stringify(await engine('get_property', 'glsl-shaders'))}`)
      await until('mpv draws with the control', async () => (await isSeen()).includes(CONTROL))
      await until('mpv draws with it', async () => (await isSeen()).includes(EFFECT.name.en))
    },
    async 'settings are there at the next start'() {
      await invoke('settings_change', { changes: { skipSeconds: OWN_SKIP_SECONDS } })
      await page.run(() => void window.__TAURI_INTERNALS__.invoke('plugin:window|close'))
      await until('it closes', () => !isRunning())
      open()
      page = await connect(PAGE)
      await rest(2000)
      assert.equal((await invoke('settings_read')).skipSeconds, OWN_SKIP_SECONDS)
    },
    'Windows offers it for films'() {
      const known = shell(
        `(Get-Item HKCU:\\Software\\Classes\\.mkv\\OpenWithProgids).Property -join ','`,
      )
      tell(`programs for .mkv: ${known}`)
      assert.match(known, /AppX/)
    },
    /** Only with `-withEngine`, which brings winget and the network. */
    ...(hasWinget && {
      async 'its button puts mpv in with winget'() {
        await invoke('stop_playing')
        await rest(1500)
        rmSync(ENGINE, { recursive: true, force: true })
        assert.equal((await invoke('program_facts')).engine, null, 'there is no mpv any more')
        await invoke('engine_add')
        const { engine: found } = await invoke('program_facts')
        tell(`winget put mpv in: ${found}`)
        assert.ok(found)
        await invoke('play_files', { files: [join(given, 'film.mkv')] })
        await until('the film moves', async () => (await engine('get_property', 'time-pos')) > 0)
      },
    }),
  }
}
