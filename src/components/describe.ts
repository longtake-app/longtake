export type TipSide = 'above' | 'below' | 'left'

export interface Description {
  text: string
  /** A second, quieter line. */
  detail?: string | null
  /** The name of an action in `config/shortcuts.json`, whose key is shown beside the text. */
  action?: string
  side?: TipSide
  /** Only when the element had to cut its own words short. */
  onlyWhenCut?: boolean
}

/** Puts the explanation on any element: `<li {...describe({ text })}>`. */
export function describe({ text, detail, action, side, onlyWhenCut }: Description) {
  return {
    'data-tip': text,
    'data-tip-detail': detail ?? undefined,
    'data-tip-action': action,
    'data-tip-side': side,
    'data-tip-when': onlyWhenCut ? 'cut' : undefined,
  }
}
