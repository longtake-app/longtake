export function limit(value: number, lowest: number, highest: number): number {
  return Math.min(highest, Math.max(lowest, value))
}

/** 0.1 + 0.2 as 0.3: what is shown to a person has two places at most. */
export function rounded(value: number, places = 2): number {
  const factor = 10 ** places
  return Math.round(value * factor) / factor
}

export function withSign(value: number): string {
  return value > 0 ? `+${value}` : String(value)
}
