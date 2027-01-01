/** The middle of the page has to be in the middle part of the visitor's window. */
const MIDDLE = '-20% 0px -44% 0px'

/**
 * `?waits`, for the page inside of the website: nothing is drawn before it was scrolled into the
 * middle, so that the visitor sees it open. Everything is loaded by then. The frame is told, for
 * the website shows a picture over it until then.
 */
export function waitForSight(): Promise<void> {
  const isWanted = new URLSearchParams(window.location.search).has('waits')
  if (!isWanted || !('IntersectionObserver' in window)) return Promise.resolve()
  const middle = document.createElement('div')
  Object.assign(middle.style, { position: 'fixed', top: '50%', width: '100%', height: '1px' })
  document.body.append(middle)
  return new Promise((resolve) => {
    const observer = new IntersectionObserver(
      (news) => {
        if (!news.some((each) => each.isIntersecting)) return
        observer.disconnect()
        middle.remove()
        window.frameElement?.setAttribute('data-open', '')
        resolve()
      },
      { rootMargin: MIDDLE },
    )
    observer.observe(middle)
  })
}
