import { playClip } from './parts/clip.mjs'
import { countChecked } from './parts/counts.mjs'
import { offerCopy } from './parts/copying.mjs'
import { offerLook } from './parts/look.mjs'
import { closeMenus, markPage } from './parts/menus.mjs'
import { movePages } from './parts/pages.mjs'
import { fillReport } from './parts/report.mjs'
import { countPresses } from './parts/presses.mjs'
import { movePressed } from './parts/press.mjs'
import { searchCards } from './parts/search.mjs'
import { drawTake } from './parts/take.mjs'

movePages()
offerLook(document.querySelector('.look'))
closeMenus()
countPresses()
movePressed(
  '.button, .look, .clip-frame button, .kinds button, .places a, .download li :is(a, button), ' +
    '.proofread-card button',
)
markPage()

document.querySelectorAll('.clip').forEach(playClip)
document.querySelectorAll('[data-copy]').forEach(offerCopy)
const take = document.querySelector('.take')
if (take) drawTake(take)
if (document.querySelector('[data-report]')) fillReport(document, location.hash)
const books = document.querySelector('.books')
if (books) void countChecked(books)
const field = document.querySelector('.search')
if (field) searchCards(field)
