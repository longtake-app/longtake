import type { Shell } from './shellTypes'

let chosen: Shell | null = null

/** Called once before anything is drawn. */
export async function connectShell(part: 'player' | 'setup' = 'player'): Promise<void> {
  if ('__TAURI_INTERNALS__' in window) {
    const { createTauriShell } = await import('./tauriShell')
    chosen = createTauriShell()
  } else if (part === 'setup') {
    const { createPretendedSetup } = await import('../../development/pretendedSetup')
    chosen = createPretendedSetup()
  } else {
    const { createPretendedShell } = await import('../../development/pretendedShell')
    const { waitForSight } = await import('../../development/waitForSight')
    await waitForSight()
    chosen = createPretendedShell()
    if (new URLSearchParams(window.location.search).has('pointing')) {
      const { offerPointing } = await import('../../development/pointing')
      offerPointing()
    }
  }
}

/** For tests, which bring their own. */
export function setShellForTest(shell: Shell): void {
  chosen = shell
}

export function shell(): Shell {
  if (!chosen) throw new Error('the shell is not connected yet')
  return chosen
}
