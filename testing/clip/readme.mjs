/**
 * The first clip of the website as a moving picture for the readme, where GitHub plays no film from
 * the project: `node testing/clip/readme.mjs`, after `node testing/clip/record.mjs`. Both are handed
 * over with `npm run website:clips`.
 */
import { join } from 'node:path'

import { convert, PROJECT, settings } from './places.mjs'

const { width, pictures, quality } = settings.readme

convert([
  ...['-i', join(PROJECT, 'website/clip/hero-en.mp4'), '-an', '-loop', '0'],
  ...['-vf', `fps=${pictures},scale=${width}:-2:flags=lanczos`],
  ...['-c:v', 'libwebp_anim', '-q:v', quality, '-compression_level', '5'],
  join(PROJECT, 'website/clip/readme.webp'),
])
