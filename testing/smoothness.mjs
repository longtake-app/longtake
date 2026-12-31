/** Measures in the real program how evenly it moves: the panel, the seek bar and the window. */
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'

import { capture, connect } from './realProgram.mjs'

const { run, rest, close } = await connect()
const invoke = (command, values) =>
  run((name, given) => window.__TAURI_INTERNALS__.invoke(name, given), command, values)
const engine = (...command) => invoke('engine_command', { command })
const property = (name) => engine('get_property', name)
const show = (what, facts) => console.log(`${what}:`, JSON.stringify(facts))

/** Counts the pictures the page draws while `work` runs; a late one took over 25 ms. */
const frames = (milliseconds) =>
  run(async (length) => {
    const times = []
    const end = performance.now() + length
    while (performance.now() < end) times.push(await new Promise(requestAnimationFrame))
    const gaps = times.slice(1).map((time, number) => time - times[number])
    const late = gaps.filter((gap) => gap > 25).length
    return { drawn: gaps.length, late, worst: Math.round(Math.max(...gaps)) }
  }, milliseconds)
const dropped = async () => [
  await property('frame-drop-count'),
  await property('decoder-frame-drop-count'),
  await property('mistimed-frame-count'),
]

/** The film's right edge as mpv tells it, and the panel's left edge, while the panel moves. */
const panelMove = () =>
  run(async () => {
    const samples = []
    document
      .querySelector('[class*=surface]')
      .dispatchEvent(new MouseEvent('contextmenu', { bubbles: true }))
    const start = performance.now()
    while (performance.now() - start < 700) {
      await new Promise(requestAnimationFrame)
      const panel = document.querySelector('aside')?.getBoundingClientRect().left
      const command = ['get_property', 'video-margin-ratio-right']
      const margin = await window.__TAURI_INTERNALS__.invoke('engine_command', { command })
      const film = window.innerWidth * (1 - margin)
      samples.push(Math.round((panel ?? window.innerWidth) - film))
    }
    const places = new Set(samples).size
    return { widestGap: Math.max(...samples.map(Math.abs)), places, atTheEnd: samples.at(-1) }
  })

/** Drags along the seek bar at the speed of a hand and waits for the film to be there. */
const drag = () =>
  run(async () => {
    const bar = document.querySelector('[role=slider][aria-valuetext*="/"]')
    bar.setPointerCapture = () => undefined
    const { left, width, top } = bar.getBoundingClientRect()
    const send = (kind, share) =>
      bar.dispatchEvent(
        new PointerEvent(kind, {
          bubbles: true,
          clientX: left + width * share,
          clientY: top + 5,
          pointerId: 1,
          button: 0,
        }),
      )
    const gaps = []
    let last = performance.now()
    send('pointerdown', 0.2)
    for (let step = 0; step < 90; step += 1) {
      const now = await new Promise(requestAnimationFrame)
      gaps.push(now - last)
      last = now
      send('pointermove', 0.2 + (0.6 * step) / 90)
    }
    send('pointerup', 0.8)
    const released = performance.now()
    const command = ['get_property', 'seeking']
    const ask = () => window.__TAURI_INTERNALS__.invoke('engine_command', { command })
    await ask()
    while (await ask()) await new Promise(requestAnimationFrame)
    const late = gaps.slice(1).filter((gap) => gap > 25).length
    const settled = Math.round(performance.now() - released)
    return { late, worst: Math.round(Math.max(...gaps.slice(1))), settled }
  })

await rest(2500)
const before = await dropped()
show('playing with the controls', await frames(3000))
show('opening the panel', await panelMove())
await rest(400)
show('closing the panel', await panelMove())
await rest(400)
show('dragging the seek bar', await drag())
await engine('seek', 5, 'absolute')
await rest(500)
const script = join(import.meta.dirname, 'resize.ps1')
const handle = process.argv[2]
const follow = execFileSync('powershell', ['-NoProfile', '-File', script, handle]).toString()
show('the film follows the window (ms)', JSON.parse(follow))
const { w, h, ml, mr, mt, mb } = await property('osd-dimensions')
const { dw, dh } = await property('video-params')
const [shown, own] = [(w - ml - mr) / (h - mt - mb), dw / dh]
show('shape of the film', { shown: shown.toFixed(3), own: own.toFixed(3) })
const after = await dropped()
show(
  'pictures lost (shown, decoded, late)',
  after.map((count, place) => count - before[place]),
)
capture('real-smooth')
close()
