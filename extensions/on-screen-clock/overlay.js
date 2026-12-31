const words = { en: 'Ends at', th: 'จบเวลา' }
const clock = document.getElementById('clock')
const [now, end] = ['now', 'end'].map((name) => document.getElementById(name))

const timeOf = (date) =>
  date.toLocaleTimeString(document.documentElement.lang, { hour: '2-digit', minute: '2-digit' })

function show({ position, duration, speed }) {
  const left = Math.max(0, (duration - position) / speed) * 1000
  const word = words[document.documentElement.lang] ?? words.en
  now.textContent = timeOf(new Date())
  end.textContent = duration > 0 ? `${word} ${timeOf(new Date(Date.now() + left))}` : ''
}

window.addEventListener('longtake-ready', async () => {
  const { isHidden = false } = await longtake.readStorage()
  clock.hidden = isHidden
})

longtake.onPlayback(show)
longtake.onCommand('toggle', () => {
  clock.hidden = !clock.hidden
  void longtake.writeStorage({ isHidden: clock.hidden })
})
