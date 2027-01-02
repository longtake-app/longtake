import { playClip } from './parts/clip.mjs'
import { offerCopy } from './parts/copying.mjs'
import { offerLook } from './parts/look.mjs'
import { closeMenus, markPage } from './parts/menus.mjs'
import { movePages } from './parts/pages.mjs'
import { fillReport } from './parts/report.mjs'
import { searchCards } from './parts/search.mjs'
import { drawTake } from './parts/take.mjs'

movePages()
offerLook(document.querySelector('.look'))
closeMenus()
markPage()

document.querySelectorAll('.clip').forEach(playClip)
document.querySelectorAll('[data-copy]').forEach(offerCopy)
const take = document.querySelector('.take')
if (take) drawTake(take)
if (document.querySelector('[data-report]')) fillReport(document, location.hash)
const field = document.querySelector('.search')
if (field) searchCards(field)
