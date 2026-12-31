import { PretendedEngine } from '../../development/pretendedEngine'
import { createPretendedShell } from '../../development/pretendedShell'
import { setShellForTest } from '../../src/bridge/shell'
import type { Shell } from '../../src/bridge/shellTypes'
import { followEngine } from '../../src/engine/engineStore'

/** The page's stores follow a pretended engine, as they follow mpv in the program. */
export async function pretend(changes: Partial<Shell> = {}) {
  const engine = new PretendedEngine()
  const shell = { ...createPretendedShell(engine), ...changes }
  setShellForTest(shell)
  await followEngine()
  return { engine, shell }
}
