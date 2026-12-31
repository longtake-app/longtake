import sampleFilm from './sampleFilm.json'
import { fileOf, filmOf, type SampleFilm } from './sampleFilms'
import type { SampleFootage } from './sampleFootage'

type Listener = (payload: unknown) => void
type Properties = Record<string, unknown>

const STEP_SECONDS = 0.1
const SECONDS_AHEAD = 180
const USUAL_VOLUME = 70
/** What a visitor of the website hears first when they switch the sound on. */
const QUIET_VOLUME = 30
const NUMBERS: Record<string, string> = { no: '-1', inf: 'inf' }

/** Behaves like mpv as far as the page can tell, for the browser, with footage, and for tests. */
export class PretendedEngine {
  readonly listeners = new Map<string, Listener>()
  readonly asked: unknown[][] = []
  private properties: Properties = {}
  private queue = [...sampleFilm.queue]
  private timer: ReturnType<typeof setInterval> | undefined

  constructor(private readonly footage?: SampleFootage) {}

  /** Of the film that plays now. */
  get film(): SampleFilm {
    return filmOf(this.properties.path as string | undefined)
  }

  start(position?: number, file?: string) {
    const film = filmOf(file)
    const begin = position ?? film.position
    const isHeard = this.footage !== undefined
    const usual = isHeard ? QUIET_VOLUME : USUAL_VOLUME
    const { volume = usual, mute = isHeard, speed = 1 } = this.properties
    this.tell('engine-starting', null)
    this.change({
      ...sampleFilm.properties,
      pause: false,
      path: film.file,
      'media-title': film.title,
      duration: film.duration,
      'time-pos': begin,
      'demuxer-cache-time': begin + SECONDS_AHEAD,
      volume,
      mute,
      speed,
      'track-list': sampleFilm.tracks,
      'chapter-list': film.chapters,
      playlist: this.entries(film),
      'sub-visibility': true,
      'ab-loop-a': 'no',
      'ab-loop-b': 'no',
    })
    this.tell('engine-news', { properties: {}, events: [{ event: 'file-loaded' }] })
    clearInterval(this.timer)
    this.timer = setInterval(() => this.move(), STEP_SECONDS * 1000)
    this.footage?.begin(film.identifier, begin)
    this.footage?.follow({ speed, volume, mute })
  }

  /** Like mpv, which says "current" of the one that plays and says nothing of the others. */
  private entries({ title }: SampleFilm) {
    return this.queue.map((name) => ({
      filename: fileOf(name),
      ...(name === title && { current: true }),
    }))
  }

  private playPlace(place: number) {
    const name = this.queue[place]
    if (name) this.start(0, fileOf(name))
  }

  private removePlace(place: number) {
    this.queue = this.queue.filter((_name, position) => position !== place)
    this.change({ playlist: this.entries(this.film) })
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
    const here = this.queue.indexOf(this.film.title)
    if (name === 'playlist-next') this.playPlace(here + 1)
    if (name === 'playlist-prev') this.playPlace(here - 1)
    if (name === 'playlist-play-index') this.playPlace(Number(first))
    if (name === 'playlist-remove') this.removePlace(Number(first))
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
    if (this.footage?.hasEnded) return this.goOn()
    const { 'time-pos': here, speed } = this.properties
    const next = this.footage?.position ?? Number(here) + STEP_SECONDS * Number(speed)
    this.change({ 'time-pos': Math.min(next, this.film.duration) })
  }

  /** The next film, or this one again when it was the last or is to be repeated. */
  private goOn() {
    const place = this.queue.indexOf(this.film.title)
    const repeats = this.properties['loop-file'] === 'inf' || place === this.queue.length - 1
    this.playPlace(repeats ? place : place + 1)
  }

  private change(properties: Properties) {
    Object.assign(this.properties, properties)
    this.tell('engine-news', { properties, events: [] })
  }

  private tell(event: string, payload: unknown) {
    this.listeners.get(event)?.(payload)
  }
}
