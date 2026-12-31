const MINUTE_CHOICES = [10, 20, 30, 45, 60, 90]
const TICK_MILLISECONDS = 500
/** The film stops a breath before its end, so that the next one does not begin. */
const BEFORE_END_SECONDS = 1.5

const words = {
  en: {
    off: 'Off',
    choose: 'When should the film pause?',
    left: 'until the film pauses',
    end: 'At the end of this film',
    minutes: (number) => `${number} min`,
    stop: 'Do not pause',
    good: 'Good night',
  },
  th: {
    off: 'ปิดอยู่',
    choose: 'ให้หยุดเล่นเมื่อไหร่ดี',
    left: 'แล้วจะหยุดเล่นให้',
    end: 'เมื่อจบเรื่องนี้',
    minutes: (number) => `${number} นาที`,
    stop: 'ไม่ต้องหยุดแล้ว',
    good: 'ฝันดีนะ',
  },
}

const element = (identifier) => document.getElementById(identifier)
const twoDigits = (number) => String(number).padStart(2, '0')

let book = words.en
let endsAt = null
let waitsForEnd = false
let playback = null

function remainingSeconds() {
  if (waitsForEnd && playback) return Math.max(0, playback.duration - playback.position)
  return endsAt === null ? null : Math.max(0, (endsAt - Date.now()) / 1000)
}

function choose({ minutes = null, end = false }) {
  endsAt = minutes === null ? null : Date.now() + minutes * 60_000
  waitsForEnd = end
  draw()
}

async function pauseNow() {
  choose({})
  await reelight.pause()
  await reelight.showMessage(book.good)
}

function draw() {
  const seconds = remainingSeconds()
  const isOn = seconds !== null
  const whole = Math.ceil(seconds ?? 0)
  element('left').textContent = isOn
    ? `${Math.floor(whole / 60)}:${twoDigits(whole % 60)}`
    : book.off
  element('hint').textContent = isOn ? book.left : book.choose
  element('stop').textContent = book.stop
  element('stop').hidden = !isOn
}

function drawChoices() {
  const buttons = MINUTE_CHOICES.map((minutes) => [book.minutes(minutes), { minutes }])
  buttons.push([book.end, { end: true }])
  element('choices').replaceChildren(
    ...buttons.map(([text, choice]) => {
      const button = document.createElement('button')
      button.textContent = text
      button.onclick = () => choose(choice)
      return button
    }),
  )
}

function tick() {
  const seconds = remainingSeconds()
  if (seconds !== null && seconds <= (waitsForEnd ? BEFORE_END_SECONDS : 0)) void pauseNow()
  else draw()
}

element('stop').onclick = () => choose({})
reelight.onPlayback((news) => {
  playback = news
})
window.addEventListener('reelight-ready', ({ detail }) => {
  book = words[detail.language] ?? words.en
  drawChoices()
  draw()
})
setInterval(tick, TICK_MILLISECONDS)
drawChoices()
draw()
