/**
 * Does everything in the demonstration once and says what comes or goes in one step, or jumps:
 * `node testing/everyMove.mjs http://127.0.0.1:18220 [panel|extensions|controls]`. Run it while
 * nothing heavy runs beside: a picture that is late looks like a jump.
 */
import assert from 'node:assert/strict'

import { openBrowser } from './ownBrowser.mjs'
import { watch } from './watchMovement.mjs'

const [, , base, only] = process.argv
/** They hold something that moves by itself: a drawn line, a sign that grows, words that fade in. */
const MOVE_INSIDE = /^(span|strong|svg)\.(anchor|sign|mark|check|place|title|line|spare|track|fill)/
/** Letters of another weight are wider at once: no font has what lies between. */
const JUMP_BY_NATURE = /The last train/
const LATE_MILLISECONDS = 40

const press = (value) => {
  const [name, place = 'body', at = 0] = [].concat(value)
  const all = [
    ...document.querySelectorAll(`${place} :is(button, [role=radio], [role=switch])`),
  ].filter((e) => (e.ariaLabel || e.textContent.trim()) === name)
  if (!all.at(at)) throw new Error('no ' + name + ' in ' + place)
  all.at(at).click()
}
const parts = {
  panel: [
    '?playing=52&steady&language=en',
    [
      ['open settings', press, 'Settings'],
      ['settings: appearance', press, 'Appearance'],
      ['settings: system', press, 'System'],
      ['settings: back to playback', press, 'Playback'],
      ['appearance again', press, 'Appearance'],
      ['language list opens', () => document.querySelector('aside button[aria-expanded]').click()],
      ['language list closes', () => document.querySelector('aside button[aria-expanded]').click()],
      ['theme: forest', press, 'Forest'],
      ['accent', () => document.querySelectorAll('aside [role=radio][aria-label]')[3].click()],
      [
        'shortcuts open',
        () =>
          [...document.querySelectorAll('aside button')]
            .find((e) => /hortcut/.test(e.textContent))
            .click(),
      ],
      ['shortcuts close', () => document.querySelector('dialog[open] header button').click()],
      ['tab: video', press, ['Video', 'aside nav']],
      ['tab: queue', press, ['Queue', 'aside nav']],
      [
        'queue: remove',
        () =>
          document
            .querySelectorAll(
              'aside [aria-label="Remove from queue"], aside [aria-label="Remove"]',
            )[0]
            .click(),
      ],
      [
        'queue: other film',
        () =>
          [...document.querySelectorAll('aside button')]
            .find((e) => /Llamigos/.test(e.textContent))
            .click(),
        null,
        1600,
      ],
      ['tab: cast', press, ['Cast to a TV', 'aside nav']],
      ['tab: tracks', press, ['Audio and subtitles', 'aside nav']],
      ['tracks: off', press, ['Off', 'aside']],
      [
        'tracks: English',
        () =>
          [...document.querySelectorAll('aside [role=radio]')]
            .find((e) => /English/.test(e.textContent))
            .click(),
      ],
      ['style page', press, 'Subtitle appearance'],
      ['font list opens', () => document.querySelector('aside button[aria-expanded]').click()],
      ['font list closes', () => document.querySelector('aside button[aria-expanded]').click()],
      ['picker opens', press, ['Custom color', 'aside']],
      ['picker closes', press, ['Custom color', 'aside']],
      ['preset box', press, 'Box'],
      ['preset standard', press, 'Standard'],
      ['style back', () => document.querySelector('aside [class*=back]').click()],
      ['panel closes', press, ['Close', 'aside']],
    ],
  ],
  extensions: [
    '?playing=52&steady&language=en',
    [
      ['open extensions', press, 'Extensions'],
      ['filter effects', press, ['Effects', 'aside']],
      ['filter scripts', press, ['Scripts', 'aside']],
      ['filter all', press, ['All', 'aside']],
      ['check updates', press, 'Check for updates', 1600],
      ['card opens', () => document.querySelector('aside article button[aria-expanded]').click()],
      ['card closes', () => document.querySelector('aside article button[aria-expanded]').click()],
      ['switch bookmarks on', press, ['Bookmarks', 'aside article'], 1200],
      ['switch bookmarks off', press, ['Bookmarks', 'aside article'], 1200],
      ['browse', press, ['Browse', 'aside']],
      [
        'search',
        () => {
          const f = document.querySelector('aside input[type=search]')
          const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set
          set.call(f, 'go to')
          f.dispatchEvent(new Event('input', { bubbles: true }))
        },
      ],
      [
        'install asks',
        () =>
          document.querySelector('aside article button:last-of-type') &&
          [...document.querySelectorAll('aside article button')].at(-1).click(),
        null,
        1700,
      ],
      ['install', press, ['Install', 'dialog[open]'], 1800],
      ['tab of the new one', press, ['Go to time', 'aside nav']],
      ['to extensions', press, ['Extensions', 'aside nav']],
      ['installed', press, ['Installed', 'aside']],
    ],
  ],
  controls: [
    '?playing=52&steady&language=en',
    [
      ['speed opens', press, 'Playback speed'],
      [
        'speed 1.5',
        () =>
          [...document.querySelectorAll('[class*=speedList] button')]
            .find((e) => e.textContent === '1.5×')
            .click(),
      ],
      ['mute', press, 'Unmute'],
      ['pause', () => document.querySelector('[class*=dock] button').click()],
      ['next', press, 'Next', 1500],
      [
        'feedback key',
        () =>
          window.dispatchEvent(
            new KeyboardEvent('keydown', { key: 'ArrowUp', code: 'ArrowUp', bubbles: true }),
          ),
      ],
      ['back home', press, 'Back to home', 1300],
      ['open url', press, 'Open URL'],
      ['close url', press, 'Open URL'],
      ['forget a film', press, 'Remove from history'],
      ['clear history', press, 'Clear history'],
      ['settings from home', press, 'Settings'],
    ],
  ],
}

const problems = []
let count = 0
for (const [part, [query, steps]] of Object.entries(parts)) {
  if (only && part !== only) continue
  const browser = await openBrowser(18400)
  await browser.size(1280, 860)
  await browser.open(`${base}/try/${query}`, 3000)
  for (const [name, act, value = null, milliseconds] of steps) {
    const { came, went, jumped, late } = await watch(browser, act, value, milliseconds)
    const seen = [...came, ...went].filter((each) => !MOVE_INSIDE.test(each))
    if (late < LATE_MILLISECONDS) seen.push(...jumped.filter((each) => !JUMP_BY_NATURE.test(each)))
    if (seen.length > 0) problems.push(`${part}, ${name}: ${seen.slice(0, 5).join(' | ')}`)
    count += 1
    await browser.rest(200)
  }
  problems.push(...browser.problems)
  await browser.close()
}
for (const each of problems) console.error(`PROBLEM ${each}`)
assert.equal(problems.length, 0)
console.log(`passed: ${count} actions, and nothing comes, goes or jumps in one step`)
