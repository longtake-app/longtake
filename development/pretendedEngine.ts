import sampleFilm from './sampleFilm.json'
import type { SampleFootage } from './sampleFootage'

type Listener = (payload: unknown) => void
type Properties = Record<string, unknown>

const STEP_SECONDS = 0.1
const NUMBERS: Record<string, string> = { no: '-1', inf: 'inf' }

/** Behaves like mpv as far as the page can tell, For the browser, with footage, and for tests. */
export class PretendedEngine {
  readonly listeners = new Map<string, Listener>()
  readonly asked: unknown[][] = []
  private properties: Properties = {}
  private timer: ReturnType<typeof setInterval> | undefined

  constructor(private readonly footage?: SampleFootage) {}

  start(position = sampleFilm.position) {
    const { file, title, duration, chapters, tracks, queue } = sampleFilm
    const folder = file.slice(0, file.lastIndexOf('\\'))
    this.tell('engine-starting', null)
    this.change({
      pause: false,
      path: file,
      'media-title': title,
      duration,
      'time-pos': position,
      'demuxer-cache-time': position + 180,
      volume: 70,
      mute: this.footage !== undefined,
      speed: 1,
      'track-list': tracks,
      'chapter-list': chapters,
      playlist: queue.map((name) => ({
        filename: `${folder}\\${name}.mkv`,
        // Like mpv, which says it of the one that plays and says nothing of the others.
        ...(file.includes(name) && { current: true }),
      })),
      'sub-visibility': true,
      'ab-loop-a': 'no',
      'ab-loop-b': 'no',
      ...sampleFilm.properties,
    })
    this.tell('engine-news', { properties: {}, events: [{ event: 'file-loaded' }] })
    clearInterval(this.timer)
    this.timer = setInterval(() => this.move(), STEP_SECONDS * 1000)
    this.footage?.begin(position)
  }

  stop() {
    clearInterval(this.timer)
    this.properties = {}
    this.footage?.end()
    this.tell('engine-ended', null)
  }

  /** The commands of mpv that the page uses, as far as they can be seen. */
  answer(command: unknown[]): unknown {
    this.asked.push(command)
    // An engine that was stopped hears nothing any more.
    if (!this.properties.path) return null
    const [name, first, second] = command as [string, string, unknown]
    if (name === 'set_property') this.set(first, second)
    if (name === 'seek') this.seek(Number(first), String(second))
    if (name === 'ab-loop') this.markRepeat()
    if (name === 'get_property') return first === 'input-bindings' ? [] : this.properties[first]
    return null
  }

  private set(name: string, value: unknown) {
    const lines: Record<string, number> = { sid: 0, 'secondary-sid': 1 }
    if (name in lines) return this.choose('sub', value, lines[name]!)
    if (name === 'aid') return this.choose('audio', value, 0)
    this.change({ [name]: NUMBERS[String(value)] ?? value })
    this.footage?.follow({ [name]: value })
  }

  private choose(type: string, identifier: unknown, line: number) {
    const tracks = this.properties['track-list'] as typeof sampleFilm.tracks
    const changed = tracks.map((track) => {
      if (track.type !== type) return track
      const isChosen = track.id === identifier
      const wasOnLine = (track['main-selection'] ?? 0) === line && track.selected
      if (isChosen) return { ...track, selected: true, 'main-selection': line }
      return wasOnLine ? { ...track, selected: false } : track
    })
    this.change({ 'track-list': changed })
  }

  private markRepeat() {
    const { 'ab-loop-a': from, 'ab-loop-b': until, 'time-pos': here } = this.properties
    if (typeof from !== 'number') this.change({ 'ab-loop-a': here })
    else if (typeof until !== 'number') this.change({ 'ab-loop-b': here })
    else this.change({ 'ab-loop-a': 'no', 'ab-loop-b': 'no' })
  }

  private seek(amount: number, way: string) {
    const duration = Number(this.properties.duration)
    const from = way.startsWith('relative') ? Number(this.properties['time-pos']) : 0
    const target = way.startsWith('absolute-percent') ? (amount / 100) * duration : from + amount
    const position = Math.min(duration, Math.max(0, target))
    this.change({ 'time-pos': position })
    this.footage?.seek(position)
  }

  private move() {
    if (this.properties.pause) return
    const { 'time-pos': here, speed } = this.properties
    const next = this.footage?.position ?? Number(here) + STEP_SECONDS * Number(speed)
    this.change({ 'time-pos': Math.min(next, sampleFilm.duration) })
  }

  private change(properties: Properties) {
    Object.assign(this.properties, properties)
    this.tell('engine-news', { properties, events: [] })
  }

  private tell(event: string, payload: unknown) {
    this.listeners.get(event)?.(payload)
  }
}
