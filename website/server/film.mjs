/**
 * Answers for the film alone. A browser that jumps within it asks for a part, and the files of the
 * website are only given whole; what lies in the cache is given in parts as well.
 */
export default {
  async fetch(request, { ASSETS: files }) {
    const cache = globalThis.caches.default
    const held = await cache.match(request)
    if (held) return held
    const { origin, pathname } = new URL(request.url)
    const whole = await files.fetch(origin + pathname)
    if (!whole.ok) return whole
    await cache.put(origin + pathname, whole)
    return (await cache.match(request)) ?? files.fetch(request)
  },
}
