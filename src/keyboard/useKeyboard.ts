import { useEffect } from 'react'

import interfaceConfiguration from '../../config/interface.json'
import { engineStore } from '../engine/engineStore'
import { playback } from '../engine/playback'
import { pressExtensionKey } from '../extensions/extensionCommands'
import { settingsStore } from '../settings/settingsStore'
import { keyboardActions } from './keyboardActions'
import { digitOf, engineKey, findShortcut, shortcutName } from './keyNames'
import { isPersonalKey } from './personalKeys'

const WITHOUT_FILM = ['openFiles', 'showShortcuts', 'goBack', 'togglePanel', 'toggleFullscreen']
const PRESSES_CONTROL = ['Space', 'Enter']
const { neverForwardedKeys } = interfaceConfiguration

/** A field takes its letters, a slider its arrows, a button the key that presses it. */
function belongsToControl({ target, code }: KeyboardEvent): boolean {
  if (!(target instanceof HTMLElement)) return false
  if (target.matches('input, textarea, select')) return true
  if (target.matches('[role="slider"]')) return code.startsWith('Arrow')
  return target.matches('button, a') && PRESSES_CONTROL.includes(code)
}

function press(event: KeyboardEvent): boolean {
  const hasFilm = engineStore.read().isRunning
  const name = engineKey(event)
  const mayForward = hasFilm && name !== null && !neverForwardedKeys.includes(name)
  if (mayForward && settingsStore.read().personalKeysFirst && isPersonalKey(name)) {
    void playback.pressKey(name)
    return true
  }
  const shortcut = findShortcut(event)
  if (shortcut && (hasFilm || WITHOUT_FILM.includes(shortcut.action))) {
    keyboardActions[shortcut.action]?.()
    return true
  }
  if (hasFilm && pressExtensionKey(shortcutName(event))) return true
  const digit = digitOf(event)
  if (hasFilm && digit !== null) {
    void playback.seekToShare(digit / 10)
    return true
  }
  // Everything else is mpv's: its own keys work as they always did.
  if (mayForward) void playback.pressKey(name)
  return mayForward
}

export function useKeyboard(): void {
  useEffect(() => {
    function hear(event: KeyboardEvent) {
      if (event.isComposing || belongsToControl(event)) return
      if (press(event)) event.preventDefault()
    }
    window.addEventListener('keydown', hear)
    return () => window.removeEventListener('keydown', hear)
  }, [])
}
