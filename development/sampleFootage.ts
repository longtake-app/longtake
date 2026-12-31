/** Where `website/film/prepare.mjs` puts the films, and where the website has them. */
const FILMS = import.meta.env.DEV ? '/website/film/ready' : './film'
const SECONDS_BETWEEN_STILLS = 2

export const coverAddress = (name: string) => `${FILMS}/${name}.jpg`

export const stillAddress = (seconds: number) =>
  `${FILMS}/stills/${Math.round(seconds / SECONDS_BETWEEN_STILLS)}.jpg`

/** Plays the open film "Spring" behind the page, where mpv draws in the program. */
export class SampleFootage {
  private readonly film = document.createElement('video')

  constructor() {
    Object.assign(this.film, { playsInline: true, loop: true, preload: 'auto' })
    Object.assign(this.film.style, {
      position: 'fixed',
      zIndex: '-1',
      inset: '0',
      width: '100%',
      height: '100%',
      background: '#000',
    })
  }

  /** Browsers let a film begin by itself only without its sound. */
  begin(position: number) {
    this.film.src = `${FILMS}/film.webm`
    this.film.poster = stillAddress(position)
    this.film.muted = true
    this.film.currentTime = position
    document.body.append(this.film)
    this.follow({ pause: false })
  }

  end() {
    this.film.pause()
    this.film.remove()
  }

  /** What the page asks of mpv, asked of the film. */
  follow(properties: Record<string, unknown>) {
    const { pause, speed, volume, mute } = properties
    if (pause === true) this.film.pause()
    if (pause === false) void this.film.play().catch(() => undefined)
    if (typeof speed === 'number') this.film.playbackRate = speed
    if (typeof volume === 'number') this.film.volume = Math.min(1, volume / 100)
    if (mute !== undefined) this.film.muted = mute === true || mute === 'yes'
  }

  seek(position: number) {
    this.film.currentTime = position
  }

  /** Nothing before the film is there, so that the clock of the page goes on by itself. */
  get position(): number | undefined {
    const isThere = this.film.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA
    return isThere && !this.film.seeking ? this.film.currentTime : undefined
  }
}
