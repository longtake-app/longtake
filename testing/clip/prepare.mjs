/** The films with chapters and subtitles, and what was watched of them before the clip begins. */
import { copyFileSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

import { convert, ENGINE, FILMS, PROJECT, settings, WORK } from './places.mjs'

const ORIGINALS = join(PROJECT, 'website/film/originals')
const FIRST_OPENED = 1798780000
const WATCHED = 0.95
const { film, drawn, watched, engine } = settings

const originalOf = (name) =>
  join(
    ORIGINALS,
    readdirSync(ORIGINALS).find((file) => file.startsWith(`${name}.`)),
  )

const clock = (seconds) =>
  new Date(Math.round(seconds * 1000)).toISOString().slice(11, 23).replace('.', ',')

function writeSubtitles(language) {
  const lines = film.subtitles[language].map((line, place) => {
    const [from, until] = [film.subtitleTimes[place], film.subtitleTimes[place + 1]]
    return `${place + 1}\n${clock(from)} --> ${clock(until - 0.05)}\n${line}\n`
  })
  const file = join(WORK, `${language}.srt`)
  writeFileSync(file, lines.join('\n'))
  return file
}

function writeChapters() {
  const starts = Object.entries(film.chapters)
  const chapters = starts.map(([start, title], place) => {
    const end = starts[place + 1]?.[0] ?? Math.floor(film.duration)
    return `[CHAPTER]\nTIMEBASE=1/1\nSTART=${start}\nEND=${end}\ntitle=${title}`
  })
  const file = join(WORK, 'chapters.txt')
  writeFileSync(file, [';FFMETADATA1', ...chapters, ''].join('\n'))
  return file
}

function makeFilm(target) {
  const languages = Object.keys(film.subtitles)
  const files = [...languages.map(writeSubtitles), writeChapters()]
  const last = String(files.length)
  const maps = ['0:v', '0:a', ...languages.map((_language, place) => String(place + 1))]
  const names = languages.flatMap((language, place) => [
    `-metadata:s:s:${place}`,
    `language=${language}`,
  ])
  convert([
    ...[originalOf(film.name), ...files].flatMap((file) => ['-i', file]),
    ...maps.flatMap((map) => ['-map', map]),
    ...['-map_metadata', last, '-map_chapters', last, '-disposition:s:0', '0'],
    ...['-vf', 'crop=ih*16/9:ih,scale=1920:1080:flags=lanczos,format=yuv420p'],
    ...['-c:v', 'h264_nvenc', '-cq', '17', '-g', '24', '-c:a', 'aac', '-c:s', 'subrip'],
    ...['-metadata:s:a:0', 'language=jpn', ...names, target],
  ])
}

/** Small, as a film of former years is, so that it is seen what an effect does for the picture. */
function makeDrawnFilm() {
  const target = join(FILMS, `${drawn.title}.mkv`)
  if (existsSync(target)) return
  const size = `crop=ih*16/9:ih,scale=-2:${drawn.height}:flags=area,format=yuv420p`
  const picture = ['-c:v', 'libx264', '-crf', '14', '-c:a', 'aac']
  convert(['-i', originalOf(drawn.name), '-vf', size, ...picture, target])
}

export function prepareFilms() {
  mkdirSync(FILMS, { recursive: true })
  makeDrawnFilm()
  for (const { name, title } of watched) {
    const target = join(FILMS, `${title}.mkv`)
    if (existsSync(target)) continue
    if (name === film.name) makeFilm(target)
    else convert(['-i', originalOf(name), '-c', 'copy', target])
  }
  mkdirSync(ENGINE, { recursive: true })
  const kept = join(ENGINE, 'watch_later')
  rmSync(kept, { recursive: true, force: true })
  const lines = [...engine, `watch-later-dir=${kept.replaceAll('\\', '/')}`, '']
  writeFileSync(join(ENGINE, 'mpv.conf'), lines.join('\n'))
}

/** As `identifier_of` in src-tauri/src/history/entries.rs. */
function identifierOf(path) {
  const mix = (hash, byte) => BigInt.asUintN(64, (hash ^ BigInt(byte)) * 0x100000001b3n)
  const hash = [...Buffer.from(path.toLowerCase())].reduce(mix, 0xcbf29ce484222325n)
  return hash.toString(16).padStart(16, '0')
}

export function prepareHistory(folder, language) {
  const data = join(PROJECT, 'testing/work', folder)
  rmSync(data, { recursive: true, force: true })
  mkdirSync(join(data, 'history-pictures'), { recursive: true })
  const entries = watched.map(({ name, title, position, duration }, place) => {
    const path = join(FILMS, `${title}.mkv`)
    const identifier = identifierOf(path)
    const cover = join(PROJECT, 'website/film/ready', name, 'cover.jpg')
    copyFileSync(cover, join(data, 'history-pictures', `${identifier}.jpg`))
    const isWatched = position / duration > WATCHED
    const openedAt = FIRST_OPENED - place
    return {
      identifier,
      film: path,
      title: `${title}.mkv`,
      position,
      duration,
      isWatched,
      openedAt,
    }
  })
  writeFileSync(join(data, 'history.json'), JSON.stringify(entries))
  writeFileSync(
    join(data, 'settings.json'),
    JSON.stringify({ language, motion: 'full', volume: 65 }),
  )
}
