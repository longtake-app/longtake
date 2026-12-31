/**
 * What a panel can use to speak with the player. It is served to every panel at
 * http://extension.localhost/host/longtake.js and puts one object on the window: `longtake`.
 *
 * Every request is a message to the player's page, which checks it against the permissions the
 * person agreed to. A request that was not agreed to is answered with an error.
 */
;(() => {
  const listeners = new Set()
  const waiting = new Map()
  let nextRequest = 1
  let latestPlayback = null

  function ask(action, values = {}) {
    return new Promise((resolve, reject) => {
      const request = nextRequest++
      waiting.set(request, { resolve, reject })
      window.parent.postMessage({ longtake: 'request', request, action, values }, '*')
    })
  }

  function settle({ request, problem, answer }) {
    const promise = waiting.get(request)
    waiting.delete(request)
    if (problem) promise?.reject(new Error(problem))
    else promise?.resolve(answer)
  }

  function greet({ language, colours, isLight }) {
    document.documentElement.lang = language
    const { style } = document.documentElement
    for (const [name, colour] of Object.entries(colours)) style.setProperty(`--${name}`, colour)
    style.colorScheme = isLight ? 'light' : 'dark'
    window.dispatchEvent(new CustomEvent('longtake-ready', { detail: { language } }))
  }

  window.addEventListener('message', (event) => {
    if (event.source !== window.parent) return
    const message = event.data ?? {}
    if (message.longtake === 'answer') settle(message)
    if (message.longtake === 'greeting') greet(message)
    if (message.longtake === 'playback') {
      latestPlayback = message.playback
      for (const listener of listeners) listener(latestPlayback)
    }
  })

  window.longtake = {
    /** Calls back with { title, file, position, duration, isPaused, speed, volume, chapters }. */
    onPlayback(listener) {
      listeners.add(listener)
      if (latestPlayback) listener(latestPlayback)
      return () => listeners.delete(listener)
    },
    play: () => ask('play'),
    pause: () => ask('pause'),
    seek: (seconds) => ask('seek', { seconds }),
    setVolume: (volume) => ask('setVolume', { volume }),
    showMessage: (text) => ask('showMessage', { text }),
    readStorage: () => ask('readStorage'),
    writeStorage: (content) => ask('writeStorage', { content }),
  }
  // Only then does every script of the panel listen for the greeting.
  window.addEventListener('DOMContentLoaded', () => {
    window.parent.postMessage({ longtake: 'hello' }, '*')
  })
})()
