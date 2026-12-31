const MINUTE = 60
const HOUR = 60 * MINUTE

const twoDigits = (value: number) => String(value).padStart(2, '0')

/** 4:05, or 1:04:05 from an hour on. */
export function formatTime(seconds: number): string {
  const whole = Math.max(0, Math.floor(Number.isFinite(seconds) ? seconds : 0))
  const hours = Math.floor(whole / HOUR)
  const minutes = Math.floor((whole % HOUR) / MINUTE)
  const rest = twoDigits(whole % MINUTE)
  return hours > 0 ? `${hours}:${twoDigits(minutes)}:${rest}` : `${minutes}:${rest}`
}
