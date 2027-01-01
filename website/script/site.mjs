import { playClip } from './parts/clip.mjs'
import { offerLook } from './parts/look.mjs'
import { closeMenus, markPage } from './parts/menus.mjs'
import { movePages } from './parts/pages.mjs'
import { searchCards } from './parts/search.mjs'
import { drawTake } from './parts/take.mjs'

movePages()
offerLook(document.querySelector('.look'))
closeMenus()
markPage()

const clip = document.querySelector('.clip')
if (clip) playClip(clip)
const take = document.querySelector('.take')
if (take) drawTake(take)
const field = document.querySelector('.search')
if (field) searchCards(field)
