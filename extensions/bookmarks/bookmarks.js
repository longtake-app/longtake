const words = {
  en: { note: 'A note, if you like', add: 'Mark', none: 'No marks in this film yet.' },
  th: { note: 'ใส่โน้ตได้ถ้าอยาก', add: 'คั่นตรงนี้', none: 'เรื่องนี้ยังไม่มีที่คั่น' },
}

const element = (identifier) => document.getElementById(identifier)
const twoDigits = (number) => String(number).padStart(2, '0')

let book = words.en
let playback = null
/** All marks, by the file they belong to. */
let marks = {}

function timeText(seconds) {
  const whole = Math.floor(seconds)
  const minutes = Math.floor(whole / 60)
  const rest = twoDigits(whole % 60)
  const hours = Math.floor(minutes / 60)
  return hours > 0 ? `${hours}:${twoDigits(minutes % 60)}:${rest}` : `${minutes}:${rest}`
}

function marksOfFilm() {
  return marks[playback?.file] ?? []
}

async function keep(changed) {
  marks = { ...marks, [playback.file]: changed.toSorted((one, other) => one.at - other.at) }
  if (changed.length === 0) delete marks[playback.file]
  draw()
  await reelight.writeStorage({ marks })
}

function markRow(mark) {
  const row = document.createElement('div')
  row.className = 'mark'
  const [open, remove] = [document.createElement('button'), document.createElement('button')]
  const [time, note] = [document.createElement('time'), document.createElement('span')]
  time.textContent = timeText(mark.at)
  note.textContent = mark.note
  open.append(time, note)
  open.onclick = () => reelight.seek(mark.at)
  remove.textContent = '×'
  remove.onclick = () => keep(marksOfFilm().filter((each) => each !== mark))
  row.append(open, remove)
  return row
}

function draw() {
  const shown = marksOfFilm()
  element('note').placeholder = book.note
  element('add').textContent = book.add
  element('none').textContent = shown.length === 0 ? book.none : ''
  element('marks').replaceChildren(...shown.map(markRow))
}

element('form').onsubmit = (event) => {
  event.preventDefault()
  if (!playback?.file) return
  const note = element('note')
  void keep([...marksOfFilm(), { at: playback.position, note: note.value.trim() }])
  note.value = ''
}

reelight.onPlayback((news) => {
  const isOtherFilm = news.file !== playback?.file
  playback = news
  if (isOtherFilm) draw()
})

window.addEventListener('reelight-ready', async ({ detail }) => {
  book = words[detail.language] ?? words.en
  marks = (await reelight.readStorage()).marks ?? {}
  draw()
})
draw()
