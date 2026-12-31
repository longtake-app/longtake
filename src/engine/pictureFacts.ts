import type { EngineState, VideoFilter, VideoParameters } from './engineTypes'

const HDR_CURVES = ['pq', 'hlg']
const HEIGHT_NAMES: [number, string][] = [
  [2000, '4K'],
  [1300, '1440p'],
  [1000, '1080p'],
  [700, '720p'],
  [560, '576p'],
  [0, 'SD'],
]
const TRUE_HDR_FILTER = 'd3d11vpp'
const SHARPENING_SHADERS = 'anime4k'

export type PictureFact =
  { kind: 'size'; name: string } | { kind: 'hdr' } | { kind: 'madeHdr' } | { kind: 'sharpened' }

type PictureState = Pick<EngineState, 'video' | 'shaders' | 'filters'>

export function isHdr(video: VideoParameters | null): boolean {
  return HDR_CURVES.includes(video?.gamma ?? '')
}

/** A film in cinema width has fewer lines, so its width counts too: 3840 × 1600 is 4K. */
export function sizeName(video: VideoParameters | null): string | null {
  if (!video?.w || !video.h) return null
  const lines = Math.max(video.h, (video.w * 9) / 16)
  return HEIGHT_NAMES.find(([lowest]) => lines >= lowest)?.[1] ?? null
}

/** "yuv420p10" and "p010" both say ten bits for each colour; no number means eight. */
export function colourBits(video: VideoParameters | null): number | null {
  const format = video?.['hw-pixelformat'] ?? video?.pixelformat
  if (!format) return null
  return Number(/^p0(1[026])|p(9|1[0246])(?:le|be)?$/.exec(format)?.slice(1).find(Boolean) ?? 8)
}

/** What makes this picture: what the film brings, and what mpv adds to it. */
export function pictureFacts({ video, shaders, filters }: PictureState): PictureFact[] {
  const name = sizeName(video)
  const isMadeHdr = filters.some((filter) => isTrueHdr(filter) && filter.enabled !== false)
  const isSharpened = shaders.some((shader) => shader.toLowerCase().includes(SHARPENING_SHADERS))
  return [
    ...(name ? [{ kind: 'size', name } as const] : []),
    ...(isHdr(video) && !isMadeHdr ? [{ kind: 'hdr' } as const] : []),
    ...(isMadeHdr ? [{ kind: 'madeHdr' } as const] : []),
    ...(isSharpened ? [{ kind: 'sharpened' } as const] : []),
  ]
}

/** NVIDIA's RTX Video HDR, which mpv has as a part of one of its filters. */
export function isTrueHdr({ name, params: options }: VideoFilter): boolean {
  return name === TRUE_HDR_FILTER && 'nvidia-true-hdr' in (options ?? {})
}
