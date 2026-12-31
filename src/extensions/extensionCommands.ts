import { chooseWords, currentLanguage, say } from '../language/words'
import { tell } from '../feedback/feedbackStore'
import { extensionStore } from './extensionStore'
import type { Extension, ExtensionCommand } from './extensionTypes'
import { runCommand } from './livingPages'

export function commandsOf({ isEnabled, permissions, commands }: Extension): ExtensionCommand[] {
  return isEnabled && permissions.includes('commands') ? commands : []
}

export function startCommand(extension: Extension, command: ExtensionCommand): void {
  if (runCommand(extension, command.identifier)) return
  const name = chooseWords(extension.name, currentLanguage())
  tell(say('extensions.notRunning', { name }))
}

/** A key for a command of an extension. Those of the player and of mpv.conf go first. */
export function pressExtensionKey(name: string): boolean {
  for (const extension of extensionStore.read().extensions) {
    const command = commandsOf(extension).find((each) => each.key === name)
    if (!command) continue
    startCommand(extension, command)
    return true
  }
  return false
}
