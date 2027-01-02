export interface Counted {
  day: string
  what: string
  country: string
  count: number
}

export function isVisit(row: Counted): boolean
export function isDownload(row: Counted): boolean
export function pageOf(row: Counted): string
export function total(rows: Counted[]): number
export function sums(rows: Counted[], nameOf: (row: Counted) => string): [string, number][]
export function lastDays(days: number, now?: number): string[]
export function byDay(rows: Counted[], days: string[]): [string, number][]
export function changeOf(now: number, before: number): number | null
export function toTable(rows: (string | number)[][]): string
