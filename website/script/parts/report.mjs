/**
 * The program opens this page with its versions behind the "#", which a browser never sends to a
 * server. They are shown, and go into the report that somebody begins from here.
 */
const PARTS = ['Longtake', 'mpv', 'Windows']
const NUMBER = /^[\w.-]{1,24}$/
const SUBJECT = 'Longtake: '

export function versionsOf(hash) {
  const numbers = hash.slice(1).split('/')
  if (numbers.length !== PARTS.length || !numbers.every((each) => NUMBER.test(each))) return null
  return numbers.map((number, place) => `${PARTS[place]} ${number}`).join(', ')
}

export function fillReport(page, hash) {
  const versions = versionsOf(hash)
  if (!versions) return
  const find = (name) => page.querySelector(`[data-report="${name}"]`)
  find('versions').textContent = versions
  find('known').hidden = false
  find('unknown').hidden = true
  const github = new URL(find('github').href)
  github.searchParams.set('versions', versions)
  find('github').href = github.href
  const body = encodeURIComponent(`\n\n\n${versions}`)
  find('mail').href += `?subject=${encodeURIComponent(SUBJECT)}&body=${body}`
}
