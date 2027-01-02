/** What has to stay in a text when it is said in another way. */
const placeholders = (text) => (text.match(/\{\w+\}/g) ?? []).sort()

/** The name of the sentence that says what is wrong, and its values. */
export function problemOf(original, text) {
  const parts = placeholders(original)
  if (parts.join() !== placeholders(text).join()) {
    return parts.length > 0 ? ['keep', { parts: parts.join(' ') }] : ['refused', {}]
  }
  if (original.split('\n').length !== text.split('\n').length) return ['lines', {}]
  return null
}

export const filled = (sentence, values = {}) =>
  sentence.replace(/\{(\w+)\}/g, (whole, name) => values[name] ?? whole)
