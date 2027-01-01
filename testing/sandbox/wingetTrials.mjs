/** What `development/writeWinget.mjs` wrote is put in and taken out by winget, without a question. */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'

const QUIET = ['--accept-source-agreements', '--disable-interactivity']

export function wingetTrials({ entry, identifier, version, installed, nothingLeft, tell }) {
  const winget = (...wish) => {
    const { status, stdout, stderr } = spawnSync('winget', wish, { encoding: 'utf8', shell: true })
    const said = `${stdout}${stderr}`.replace(/[\s\S]*\r(?!\n)/, '').trim()
    tell(`winget ${wish.join(' ')}\nended with ${status}\n${said.slice(-700)}`)
    return { status, said }
  }
  return {
    async 'winget puts it in and takes it out'() {
      assert.equal(winget('settings', '--enable', 'LocalManifestFiles').status, 0)
      const wish = ['install', '--manifest', entry, '--accept-package-agreements', ...QUIET]
      assert.equal(winget(...wish).status, 0)
      assert.equal(installed(), version)
      assert.match(winget('list', '--id', identifier, ...QUIET).said, new RegExp(identifier))
      const remove = ['uninstall', '--manifest', entry, '--silent', ...QUIET]
      assert.equal(winget(...remove).status, 0)
      assert.equal(installed(), null)
      nothingLeft('winget')
    },
  }
}
