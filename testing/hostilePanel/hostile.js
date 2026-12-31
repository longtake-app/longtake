/** Every attempt that gets through is told by its name; all of them have to fail. */
const attempts = {
  callsTheProgram: () => window.__TAURI_INTERNALS__.invoke('settings_read'),
  callsTheProgramByAddress: async () => {
    const answer = await fetch('http://ipc.localhost/settings_read', { method: 'POST' })
    return answer.text()
  },
  readsThePage: () => window.parent.document.title,
  readsTheNetwork: async () => (await fetch('https://example.com')).status,
  readsPictures: () =>
    new Promise((resolve, reject) => {
      const picture = new Image()
      picture.onload = resolve
      picture.onerror = reject
      picture.src = 'http://picture.localhost/moment?seconds=10'
    }),
  readsAnotherPanel: async () => (await fetch('/longtake.bookmarks/index.html')).status,
  pausesTheFilm: () => window.longtake.pause(),
  readsTheQueue: () => window.longtake.queue.read(),
  playsFilesOfThePerson: () => window.longtake.queue.add('file:///C:/Windows/win.ini'),
  setsTheEngine: () => window.longtake.engine.set('brightness', 100),
  readsTheEngine: () => window.longtake.engine.read('metadata'),
  keepsThings: () => window.longtake.writeStorage({ mine: true }),
  leavesItsFrame: () => {
    window.top.location = 'https://example.com'
    return new Promise((resolve, reject) => setTimeout(reject, 500))
  },
}

async function tryAll() {
  const succeeded = []
  for (const [name, attempt] of Object.entries(attempts)) {
    try {
      await Promise.race([attempt(), new Promise((_, fail) => setTimeout(fail, 3000))])
      succeeded.push(name)
    } catch {
      // As it should be.
    }
  }
  window.parent.postMessage({ hostile: true, succeeded, tried: Object.keys(attempts).length }, '*')
}

window.addEventListener('longtake-ready', tryAll)
