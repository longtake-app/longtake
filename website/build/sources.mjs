/** The places that hand Longtake out: the installer of this website, and others. */
import { site } from './files.mjs'
import { signOf } from './signs.mjs'
import { escape } from './template.mjs'

const INSTALLER = { id: 'installer', icon: 'download', isOpen: true }

const withInstaller = (address, others) => [{ ...INSTALLER, address }, ...others]
const nameOf = ({ id, name }, words) => escape(name ?? words[`sources.${id}`])

/** The badge of Microsoft as it is, one for light pages and one for dark ones. */
const badgeOf = ({ badge }, language) =>
  ['light', 'dark']
    .map((page) => {
      const file = `${badge}-${language}-on-${page}.svg`
      return `<img class="on-${page}" src="/badges/${file}" width="161" height="44" alt="" />`
    })
    .join('')

/** A place that is not open yet is named, and leads nowhere. */
function sourceCard(source, language, words) {
  const { id, icon, address, command, badge, isOpen } = source
  const soon = isOpen ? '' : ` <em>${escape(words['sources.soon'])}</em>`
  const order = isOpen && command ? `<code>${escape(command)}</code>` : ''
  const inside = `${signOf(icon)}<strong>${nameOf(source, words)}${soon}</strong>
    <span>${escape(words[`sources.${id}Text`])}${order}
    ${isOpen && badge ? badgeOf(source, language) : ''}</span>`
  if (!isOpen || !address) return `<div>${inside}</div>`
  return `<a href="${escape(address)}" data-counted="${id}">${inside}</a>`
}

export const sourceCards = (language, words, others = site.sources) =>
  others.map((source) => sourceCard(source, language, words)).join('\n')

function sourceChoice(source, words) {
  const { id, icon, address, command, isOpen } = source
  const note = words[isOpen ? `sources.${id}Note` : 'sources.soon']
  const inside = `${signOf(icon)}<strong>${nameOf(source, words)}</strong>
    <small>${escape(note.replace('{size}', site.downloadSize))}</small>`
  if (!isOpen) return `<li><div>${inside}</div></li>`
  const counted = `data-counted="${id}"`
  if (address) return `<li><a href="${escape(address)}" ${counted}>${inside}</a></li>`
  return `<li><button type="button" ${counted} data-copy="${escape(command)}"
    data-copied="${escape(words['sources.copied'])}">${inside}</button></li>`
}

/** The button to download opens the choice of where to get it from. */
export function downloadMenu(words, installerAddress, others = site.sources) {
  const choices = withInstaller(installerAddress, others)
  return `<details class="menu download">
    <summary class="button">${escape(words['hero.download'])}</summary>
    <ul>${choices.map((source) => sourceChoice(source, words)).join('')}</ul>
  </details>`
}

/** One line for the home page: where else it is, and where it will be. */
export function otherSources(words, others = site.sources) {
  const lineOf = (isOpen, text) => {
    const names = others.filter((source) => source.isOpen === isOpen).map(({ name }) => name)
    return names.length ? escape(text.replace('{sources}', names.join(words['sources.and']))) : ''
  }
  const lines = [lineOf(true, words['sources.also']), lineOf(false, words['sources.later'])]
  return lines.filter(Boolean).join(' ')
}
