import { invoke } from '@tauri-apps/api/core'
import { listen } from '@tauri-apps/api/event'
import { getCurrentWebview } from '@tauri-apps/api/webview'
import { getCurrentWindow } from '@tauri-apps/api/window'
import { open } from '@tauri-apps/plugin-dialog'

import type { Shell } from './shellTypes'

const PICTURES = 'http://picture.localhost'
const PANELS = 'http://extension.localhost'

export function createTauriShell(): Shell {
  const window = getCurrentWindow()
  return {
    invoke: (command, values) => invoke(command, values),
    listen: (event, listener) =>
      listen(event, (message) => listener(message.payload as Parameters<typeof listener>[0])),
    pictureAddress: (path) => `${PICTURES}/${path}`,
    panelAddress: (path) => `${PANELS}/${path}`,
    chooseFiles: async ({ title, name, endings, folder }) => {
      const chosen = await open({
        title,
        directory: folder ?? false,
        multiple: !folder,
        filters: folder ? [] : [{ name, extensions: endings }],
      })
      if (chosen === null) return []
      return Array.isArray(chosen) ? chosen : [chosen]
    },
    window: {
      minimize: () => window.minimize(),
      toggleMaximize: () => window.toggleMaximize(),
      isMaximized: () => window.isMaximized(),
      close: () => window.close(),
      startDragging: () => window.startDragging(),
      setFullscreen: (isFullscreen) => window.setFullscreen(isFullscreen),
      isFullscreen: () => window.isFullscreen(),
      setStaysOnTop: (staysOnTop) => window.setAlwaysOnTop(staysOnTop),
      setTitle: (title) => window.setTitle(title),
      onDrop: (listener) =>
        getCurrentWebview().onDragDropEvent(({ payload }) => {
          if (payload.type === 'drop') listener({ kind: 'dropped', files: payload.paths })
          else if (payload.type === 'leave') listener({ kind: 'left' })
          else listener({ kind: 'over' })
        }),
    },
  }
}
