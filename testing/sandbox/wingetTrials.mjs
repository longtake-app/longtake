/** What `development/writeWinget.mjs` wrote is put in and taken out by winget, without a question. */
import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { env } from 'node:process'
import { setTimeout as rest } from 'node:timers/promises'

const LONGEST_MILLISECONDS = 90000
const CLEARED_MILLISECONDS = 3000
const LOGS = join(
  env.LOCALAPPDATA,
  'Packages/Microsoft.DesktopAppInstaller_8wekyb3d8bbwe/LocalState/DiagOutputDir',
)
const QUIET = ['--accept-source-agreements', '--disable-interactivity']

/**
 * winget marks a file from an entry on this PC as one from the web, and Windows asks a person about
 * it. It trusts those of its own repository. SandboxTest.ps1 of winget-pkgs sets the same.
 */
function askNobody() {
  const place = 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Policies\\Associations'
  const wish = ['add', place, '/v', 'ModRiskFileTypes', '/t', 'REG_SZ', '/d', '.exe;.msi', '/f']
  execFileSync('reg', wish, { stdio: 'ignore' })
}

/** What winget did last, and what still runs, when it does not come to an end. */
function whereItStands() {
  const logs = existsSync(LOGS) ? readdirSync(LOGS).map((name) => join(LOGS, name)) : []
  const newest = logs.sort((one, other) => statSync(other).mtimeMs - statSync(one).mtimeMs)[0]
  const list =
    "Get-CimInstance Win32_Process | Where-Object CommandLine -match 'longtake|winget|smartscreen'"
  const running = execFileSync(
    'powershell',
    ['-NoProfile', '-Command', `${list} | ForEach-Object { $_.CommandLine }`],
    { encoding: 'utf8' },
  )
  return `${newest ? readFileSync(newest, 'utf8').slice(-3500) : 'no log'}\nrunning:\n${running}`
}

export function wingetTrials({ entry, name, version, installed, nothingLeft, tell }) {
  const winget = (...wish) => {
    const { status, stdout, stderr } = spawnSync('winget', wish, {
      encoding: 'utf8',
      shell: true,
      timeout: LONGEST_MILLISECONDS,
    })
    const said = `${stdout}${stderr}`.replace(/[\s\S]*\r(?!\n)/, '').trim()
    tell(`winget ${wish.join(' ')}\nended with ${status}\n${said.slice(-700)}`)
    if (status !== 0) tell(whereItStands())
    return { status, said }
  }
  return {
    async 'winget puts it in and takes it out'() {
      askNobody()
      assert.equal(winget('settings', '--enable', 'LocalManifestFiles').status, 0)
      const wish = ['install', '--manifest', entry, '--accept-package-agreements', ...QUIET]
      assert.equal(winget(...wish).status, 0)
      assert.equal(installed(), version)
      // By its name: under its identifier it is known only once the repository has it.
      assert.ok(winget('list', '--name', name, ...QUIET).said.includes(version))
      const remove = ['uninstall', '--manifest', entry, '--silent', ...QUIET]
      assert.equal(winget(...remove).status, 0)
      // An uninstaller of NSIS works on in a copy of itself after it has answered.
      await rest(CLEARED_MILLISECONDS)
      assert.equal(installed(), null)
      nothingLeft('winget')
    },
  }
}
