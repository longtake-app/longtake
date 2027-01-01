/**
 * What the screen shows at its very edge while the program takes all of it: nothing but the program.
 * Windows drew a line there, and the desktop behind round corners. The older version is looked at
 * too, so that it is known whether this PC would draw them at all.
 */
import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import { copyFileSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { setTimeout as rest } from 'node:timers/promises'

import { connect, openPort } from './ownWindow.mjs'

const PROGRAM = 'longtake.exe'
const PAGE = 'tauri.localhost'

/** The colours of the outermost pixels: of the corner, and of the middle of each side. */
const READ_EDGES = `
Add-Type -AssemblyName System.Drawing, System.Windows.Forms
$screen = [Windows.Forms.Screen]::PrimaryScreen.Bounds
$picture = New-Object Drawing.Bitmap $screen.Width, $screen.Height
[Drawing.Graphics]::FromImage($picture).CopyFromScreen(0, 0, 0, 0, $screen.Size)
$right, $bottom = ($screen.Width - 1), ($screen.Height - 1)
$middle, $half = [int]($right / 2), [int]($bottom / 2)
$points = @(0, 0), @($right, 0), @(0, $half), @($right, $half), @($middle, 0), @($middle, $bottom)
($points | ForEach-Object { $picture.GetPixel($_[0], $_[1]).Name }) -join ' '
`
const readEdges = () =>
  execFileSync('powershell', ['-NoProfile', '-Command', READ_EDGES], { encoding: 'utf8' })
    .trim()
    .split(' ')

export function edgeTrials({ given, before, place, quietly, tell }) {
  const program = join(place, PROGRAM)

  async function look(name) {
    const child = spawn(program, { stdio: 'ignore' })
    const ended = new Promise((resolve) => child.on('exit', resolve))
    const page = await connect(PAGE)
    await rest(2500)
    // One colour that nothing else has, so that whatever Windows adds is seen.
    await page.run(() => {
      const sheet = document.createElement('div')
      sheet.style = 'position: fixed; inset: 0; z-index: 2147483647; background: #ff00ff'
      document.body.append(sheet)
    })
    const fill = (value) =>
      page.run(
        (isFull) =>
          window.__TAURI_INTERNALS__.invoke('plugin:window|set_fullscreen', {
            label: 'main',
            value: isFull,
          }),
        value,
      )
    await fill(true)
    await rest(2000)
    const edges = readEdges()
    tell(`${name}: ${edges.join(' ')}`)
    await fill(false)
    await rest(800)
    child.kill()
    await ended
    return edges
  }

  return {
    async 'nothing is drawn around the program on the whole screen'() {
      await quietly(join(given, `Longtake_${before}_x64-setup.exe`))
      openPort(PROGRAM)
      await look(`the edges of ${before}`)
      copyFileSync(join(given, PROGRAM), program)
      const edges = await look('the edges of the new one')
      assert.deepEqual([...new Set(edges)], ['ffff00ff'])
    },
    async 'a report of a problem begins in the browser, with the versions'() {
      const words = JSON.parse(readFileSync(join(given, 'program.words.json'), 'utf8'))
      const child = spawn(program, { stdio: 'ignore' })
      const page = await connect(PAGE)
      await rest(2500)
      for (const name of ['control.settings', 'settings.view.system', 'settings.report']) {
        await page.run((wanted) => {
          const all = [...document.querySelectorAll('button')]
          all.find((each) => (each.ariaLabel || each.textContent).trim() === wanted).click()
        }, words[name])
        await rest(1200)
      }
      await rest(5000)
      const list = "Get-CimInstance Win32_Process | Where-Object CommandLine -match '/report/'"
      const command = `${list} | ForEach-Object { $_.CommandLine }`
      const opened = execFileSync('powershell', ['-NoProfile', '-Command', command], {
        encoding: 'utf8',
      })
      const address = /https:\S+\/report\/#[\d.]+\/(none|[\d.]+)\/[\d.]+/.exec(opened)?.[0]
      tell(`opened: ${address ?? opened.slice(0, 600)}`)
      child.kill()
      assert.ok(address, 'the browser got the whole address')
    },
  }
}
