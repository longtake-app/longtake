const SIGNS = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }

export const escape = (text) => String(text).replace(/[&<>"]/g, (sign) => SIGNS[sign])

/** `counted` is one of the names in `site.json` under which the website counts its presses. */
export function link(address, text, look = 'button', counted = '') {
  const mark = counted && ` data-counted="${counted}"`
  return address ? `<a class="${look}" href="${escape(address)}"${mark}>${escape(text)}</a>` : ''
}

/** What a page asks for and nobody knows is a mistake, not a gap. */
export function fill(template, values) {
  return template.replace(/\{\{([\w.]+)\}\}/g, (_whole, name) => {
    if (!(name in values)) throw new Error(`nobody knows {{${name}}}`)
    return values[name]
  })
}
