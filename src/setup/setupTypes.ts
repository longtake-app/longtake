/** What `src-tauri/src/setup` says and wants to know. */
export interface SetupFacts {
  isUninstalling: boolean
  standing: Standing
  version: string
  installedVersion: string | null
  folder: string
  language: string
  hasEngine: boolean
  canAddEngine: boolean
}

/** How the version on this PC compares with the one that is to be put in. */
export type Standing = 'fresh' | 'older' | 'same' | 'newer'

export type Step =
  'preparing' | 'copying' | 'finishing' | 'engineFetching' | 'engineAdding' | 'undoing'

export interface Progress {
  step: Step
  share: number
  fetched: number
  /** 0 when nobody knows it. */
  whole: number
}

export type Outcome = 'done' | 'withoutEngine' | 'cancelled'

export interface Failure {
  kind: 'running' | 'notWritable' | 'noRoom' | 'other'
  text?: string
}

export interface Wishes {
  folder: string
  wantsShortcut: boolean
  wantsEngine: boolean
  removesData: boolean
  closesRunning: boolean
  language: string | null
  enginePath: string | null
}

export type Kind = 'install' | 'update' | 'repair' | 'uninstall'
export type Stage = 'ready' | 'working' | 'end'
/** The pages on which something is chosen. */
export type Question = Standing | 'uninstall' | 'running' | 'failed'
export type End =
  | Kind
  | 'withoutEngine'
  | 'engineFailed'
  | 'asDefault'
  | 'choosing'
  | 'chosen'
  | 'cancelled'
  | 'kept'
