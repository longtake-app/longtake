import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, it } from 'vitest'

import { version } from '../package.json'

it('has notes for this version, and every picture of its page lies here', () => {
  const folder = mkdtempSync(join(tmpdir(), 'longtake-notes-'))
  const file = join(folder, 'page.md')
  execFileSync(process.execPath, ['development/releaseNotes.mjs', version, file])
  const page = readFileSync(file, 'utf8')
  rmSync(folder, { recursive: true })
  const pictures = [...page.matchAll(/docs\/release\/([\w-]+\.\w+)/g)].map(([, name]) => name)
  expect(pictures).toContain('banner.png')
  for (const name of pictures) expect(existsSync(`docs/release/${name}`), name).toBe(true)
  expect(page).toContain(`/v${version}/Longtake_${version}_x64-setup.exe`)
})
