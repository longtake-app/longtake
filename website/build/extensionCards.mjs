/** The store as a visitor sees it: what comes with the program, and what can be added. */
import { site } from './files.mjs'
import { shippedManifests, signOf } from './signs.mjs'
import { readCatalogue } from './store.mjs'
import { escape } from './template.mjs'

const choose = (texts, language) => texts[language] ?? texts.en
/** The pictures lie on this website, wherever it is looked at. */
const here = (address) => escape(address.replace(site.address, ''))

function tile({ kind, icon }, own) {
  const picture = own ? `<img src="${here(own)}" width="56" height="56" alt="" />` : signOf(icon)
  return `<span class="tile" data-kind="${kind}">${picture}</span>`
}

function strip(pictures, name) {
  if (pictures.length === 0) return ''
  const shown = pictures.map(
    (address) =>
      `<img src="${here(address)}" width="1280" height="720" alt="${name}" loading="lazy" />`,
  )
  return `<div class="strip">${shown.join('')}</div>`
}

/** What it may do, in the words of the program. */
function rightsOf({ kind, permissions = [], addresses = [] }, reaches, words) {
  if (kind === 'effect') return [words['permission.effect']]
  if (kind === 'script') {
    return [words['permission.everything'], ...reaches.map((reach) => words[`reach.${reach}`])]
  }
  const names = addresses.map((address) => address.replace('https://', '')).join(', ')
  return permissions.map((each) => words[`permission.${each}`].replace('{addresses}', names))
}

function card({ manifest, licence, reaches = [], icon, pictures = [] }, language, words) {
  const { identifier, kind, author, version, website } = manifest
  const name = escape(choose(manifest.name, language))
  const title = website ? `<a href="${escape(website)}">${name}</a>` : name
  const origin = licence ? `${author} ${version} · ${licence}` : words['list.builtIn']
  const rights = rightsOf(manifest, reaches, words).map((right) => `<li>${escape(right)}</li>`)
  return `<li id="${escape(identifier)}" data-kind="${kind}">
    ${tile(manifest, icon)}
    <div>
      <strong>${title}</strong><small>${escape(origin)}</small>
      <p>${escape(choose(manifest.description, language))}</p>
      ${strip(pictures, name)}
      <ul class="rights">${rights.join('')}</ul>
    </div>
    <span class="kind">${escape(words[`list.kind.${kind}`])}</span>
  </li>`
}

export function extensionCards(language, words) {
  const shipped = shippedManifests().map((manifest) => ({ manifest }))
  const all = [...shipped, ...readCatalogue().entries]
  return all.map((extension) => card(extension, language, words)).join('\n')
}
