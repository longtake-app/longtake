const SIGNS = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }

export const escape = (text) => String(text).replace(/[&<>"]/g, (sign) => SIGNS[sign])

export const link = (address, text, look = 'button') =>
  address ? `<a class="${look}" href="${escape(address)}">${escape(text)}</a>` : ''

/** What a page asks for and nobody knows is a mistake, not a gap. */
export function fill(template, values) {
  return template.replace(/\{\{([\w.]+)\}\}/g, (_whole, name) => {
    if (!(name in values)) throw new Error(`nobody knows {{${name}}}`)
    return values[name]
  })
}
