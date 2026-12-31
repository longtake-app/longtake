/** Something else that plays the film in place of mpv: a television. */
export interface Remote {
  setPaused: (isPaused: boolean) => Promise<unknown>
  seekTo: (seconds: number) => Promise<unknown>
}

let remote: Remote | null = null

export function setRemote(next: Remote | null): void {
  remote = next
}

/** The controls ask here first, so that every button and key does there what it does here. */
export const currentRemote = () => remote
