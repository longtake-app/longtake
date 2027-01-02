/** Builds the website into `website/output`: `npm run website`. */
import { execFileSync } from 'node:child_process'
import { cpSync, rmSync } from 'node:fs'
import { join } from 'node:path'

import { fetchClips } from '../film/clips.mjs'
import { OUTPUT, PROJECT, site, write } from './files.mjs'
import { readSigns } from './signs.mjs'
import { buildStore, copyStore } from './store.mjs'
import { checkLinks } from './checkLinks.mjs'
import { buildDashboard } from './dashboard.mjs'
import { buildDocument } from './documents.mjs'
import { buildMissingPage, buildPage } from './pages.mjs'
import { buildReference } from './reference.mjs'

function run(program, options) {
  execFileSync(process.execPath, [join(PROJECT, 'node_modules', program), ...options], {
    cwd: PROJECT,
    stdio: ['ignore', 'ignore', 'inherit'],
  })
}

await fetchClips()
buildStore()
await readSigns()
rmSync(OUTPUT, { recursive: true, force: true })
const places = [
  ...site.languages.flatMap((language) => site.pages.map((page) => buildPage(language, page))),
  ...site.languages.flatMap((language) =>
    Object.entries(site.documents).map((document) => buildDocument(language, document)),
  ),
]
site.languages.forEach(buildMissingPage)
buildDashboard()
function copy(places) {
  for (const [from, to] of Object.entries(places)) {
    cpSync(join(PROJECT, from), join(OUTPUT, to), { recursive: true })
  }
}
copy(site.copies)

const demonstration = [
  '--base=/try/',
  '--mode=demonstration',
  '--outDir=website/output/try',
  '--logLevel=error',
]
run('vite/bin/vite.js', ['build', ...demonstration])
// After it, because it empties its folder. Ours last, so that no name can take their place.
copyStore()
copy(site.film)
execFileSync(
  process.execPath,
  ['development/gatherLicences.mjs', 'website/output/try/licences.txt'],
  {
    cwd: PROJECT,
  },
)
site.languages.forEach(buildReference)
checkLinks()

const addresses = places.map((place) => `  <url><loc>${site.address}${place}</loc></url>`)
write(
  'sitemap.xml',
  `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${addresses.join('\n')}
</urlset>
`,
)
write('robots.txt', `User-agent: *\nDisallow: /try/\nSitemap: ${site.address}/sitemap.xml\n`)
console.log(`${places.length} pages in website/output`)
