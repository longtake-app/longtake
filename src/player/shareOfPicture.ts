import type { ScreenSize } from '../engine/engineTypes'

/** A place across the window as a share of the picture, which may have black beside it. */
export function shareOfPicture(place: number, screen: ScreenSize | null): number {
  const { w: width = 0, ml: left = 0, mr: right = 0 } = screen ?? {}
  const picture = width - left - right
  if (picture <= 0) return place
  return Math.min(1, Math.max(0, (place * width - left) / picture))
}
