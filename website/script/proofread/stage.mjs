/** The app in its frame: it tells which text was pointed at, and is told what to show. */
const SCENES = { playing: 'playing', home: 'home', first: 'missing' }

export function openStage(frame, language, hear) {
  const say = (message) => frame.contentWindow?.postMessage(message, location.origin)
  let isPointing = true
  addEventListener('message', ({ data, origin, source }) => {
    if (origin !== location.origin || source !== frame.contentWindow) return
    hear[data.kind]?.(data)
  })
  frame.addEventListener('load', () => say({ kind: 'pointing', isOn: isPointing }))
  return {
    show: (name) => say({ kind: 'show', name }),
    try: (name, text) => say({ kind: 'try', language, name, text }),
    point(isOn) {
      isPointing = isOn
      say({ kind: 'pointing', isOn })
    },
    open(scene) {
      frame.src = `/try/?${SCENES[scene]}&steady&pointing&language=${language}`
    },
  }
}
