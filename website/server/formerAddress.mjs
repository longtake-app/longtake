/** Leads from the address the website had before, and from `www`, to the same page of today. */
const TODAY = 'longtakeplayer.com'
const MOVED_FOR_GOOD = 308

export default {
  fetch(request) {
    const address = new URL(request.url)
    address.protocol = 'https:'
    address.host = TODAY
    return Response.redirect(address.href, MOVED_FOR_GOOD)
  },
}
