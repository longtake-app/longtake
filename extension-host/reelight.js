/**
 * What a panel can use to speak with the player. It is served to every panel at
 * http://extension.localhost/host/reelight.js and puts one object on the window: `reelight`.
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
      window.parent.postMessage({ reelight: 'request', request, action, values }, '*')
    })
  }

  function settle({ request, problem, answer }) {
    const promise = waiting.get(request)
    waiting.delete(request)
    if (problem) promise?.reject(new Error(problem))
    else promise?.resolve(answer)
  }

  function greet({ language, accent }) {
    document.documentElement.lang = language
    document.documentElement.style.setProperty('--accent', accent)
    window.dispatchEvent(new CustomEvent('reelight-ready', { detail: { language } }))
  }

  window.addEventListener('message', (event) => {
    if (event.source !== window.parent) return
    const message = event.data ?? {}
    if (message.reelight === 'answer') settle(message)
    if (message.reelight === 'greeting') greet(message)
    if (message.reelight === 'playback') {
      latestPlayback = message.playback
      for (const listener of listeners) listener(latestPlayback)
    }
  })

  window.reelight = {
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
    window.parent.postMessage({ reelight: 'hello' }, '*')
  })
})()
