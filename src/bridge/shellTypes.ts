/** What the page needs from the program around it. In a browser a pretended one answers. */
export interface Shell {
  invoke: <Answer>(command: string, values?: Record<string, unknown>) => Promise<Answer>
  listen: <Payload>(event: string, listener: (payload: Payload) => void) => Promise<() => void>
  pictureAddress: (path: string) => string
  panelAddress: (path: string) => string
  chooseFiles: (choice: FileChoice) => Promise<string[]>
  window: ShellWindow
}

export interface FileChoice {
  title: string
  name: string
  endings: string[]
  folder?: boolean
}

export interface ShellWindow {
  minimize: () => Promise<void>
  toggleMaximize: () => Promise<void>
  isMaximized: () => Promise<boolean>
  close: () => Promise<void>
  startDragging: () => Promise<void>
  setFullscreen: (isFullscreen: boolean) => Promise<void>
  isFullscreen: () => Promise<boolean>
  setStaysOnTop: (staysOnTop: boolean) => Promise<void>
  setTitle: (title: string) => Promise<void>
  onDrop: (listener: (drop: Drop) => void) => Promise<() => void>
}

export type Drop = { kind: 'over' } | { kind: 'left' } | { kind: 'dropped'; files: string[] }
