/** A colour as a person picks it: hue from 0 to 360, the others from 0 to 1. */
export interface Shade {
  hue: number
  saturation: number
  brightness: number
}

const CIRCLE = 360
const SIXTH = 60

/** `#4766fa` and the like. A grey has no hue of its own, and gets `usualHue`. */
export function shadeOf(colour: string, usualHue = 0): Shade {
  const [red = 0, green = 0, blue = 0] = [1, 3, 5].map(
    (place) => Number.parseInt(colour.slice(place, place + 2), 16) / 255,
  )
  const brightness = Math.max(red, green, blue)
  const range = brightness - Math.min(red, green, blue)
  if (range === 0) return { hue: usualHue, saturation: 0, brightness }
  let sixths = (green - blue) / range
  if (brightness === green) sixths = (blue - red) / range + 2
  else if (brightness === blue) sixths = (red - green) / range + 4
  return {
    hue: (sixths * SIXTH + CIRCLE) % CIRCLE,
    saturation: range / brightness,
    brightness,
  }
}

export function colourOf({ hue, saturation, brightness }: Shade): string {
  const part = (offset: number) => {
    const place = (offset + hue / SIXTH) % 6
    const share = Math.max(0, Math.min(place, 4 - place, 1))
    const value = brightness * (1 - saturation * share)
    return Math.round(value * 255)
      .toString(16)
      .padStart(2, '0')
  }
  return `#${part(5)}${part(3)}${part(1)}`
}
