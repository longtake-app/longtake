import sampleFilm from './sampleFilm.json'

export interface SampleFilm {
  identifier: string
  title: string
  file: string
  duration: number
  chapters: { title: string; time: number }[]
  /** Where it begins when nobody says. */
  position: number
}

const folder = sampleFilm.file.slice(0, sampleFilm.file.lastIndexOf('\\'))
export const fileOf = (title: string) => `${folder}\\${title}.mkv`

const spring: SampleFilm = sampleFilm
const others = sampleFilm.others.map((film) => ({
  ...film,
  file: fileOf(film.title),
  chapters: [],
  position: 0,
}))

export const sampleFilms = [spring, ...others]

/** The film of a file. One that is not among them is Spring, as everything has to be something. */
export function filmOf(file: string | undefined): SampleFilm {
  return sampleFilms.find(({ title }) => file?.includes(title)) ?? spring
}
