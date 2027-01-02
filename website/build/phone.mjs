/** The phone beside the player on the first page, once the version handed out has a remote. */
import { argv } from 'node:process'

import { read, site } from './files.mjs'
import { homeOf } from './pages.mjs'
import { escape, fill } from './template.mjs'

/** `npm run website -- --upcoming` also shows what the next version brings. */
const isShown = site.hasPhoneRemote || argv.includes('--upcoming')
const NOTHING = { tryOptions: '', tryLook: '', phoneStage: '', phoneWords: '' }

export function phoneParts(language, words) {
  if (!isShown) return NOTHING
  const values = {
    language,
    home: homeOf(language),
    'phone.how': escape(words['phone.how']),
    'phone.title': escape(words['phone.remote.title']),
    'phone.text': escape(words['phone.remote.text']),
  }
  return {
    tryOptions: '&amp;remote',
    tryLook: ' has-phone',
    phoneStage: fill(read('website/parts/phone.html'), values),
    phoneWords: fill(read('website/parts/phoneWords.html'), values),
  }
}
