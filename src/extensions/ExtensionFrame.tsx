import { useEffect, useRef } from 'react'

import { shell } from '../bridge/shell'
import { engineStore } from '../engine/engineStore'
import { coloursOf, themeOf } from '../settings/appearance'
import { settingsStore } from '../settings/settingsStore'
import { chooseWords, useWords } from '../language/words'
import styles from './ExtensionFrame.module.css'
import type { Extension } from './extensionTypes'
import { answerPanel, playbackFor } from './panelRequests'

interface PanelMessage {
  longtake?: string
  request?: number
  action?: unknown
  values?: unknown
}

/** Often enough for a clock, seldom enough to cost nothing. */
const TELL_MILLISECONDS = 250

/**
 * The page of a panel, shut in: it has no way to the engine, the disk or this page, and speaks
 * through messages that `answerPanel` checks.
 */
export function ExtensionFrame({ extension }: { extension: Extension }) {
  const { language } = useWords()
  const frame = useRef<HTMLIFrameElement>(null)
  usePlaybackNews(frame, extension)
  useAnswers(frame, extension, language)
  return (
    <iframe
      ref={frame}
      className={styles.frame}
      title={chooseWords(extension.name, language)}
      sandbox="allow-scripts allow-forms"
      src={shell().panelAddress(`${extension.identifier}/${extension.files[0]}`)}
    />
  )
}

type FrameReference = React.RefObject<HTMLIFrameElement | null>

function send(frame: FrameReference, message: object) {
  // The frame has no origin of its own to name; what is sent holds nothing secret.
  frame.current?.contentWindow?.postMessage(message, '*')
}

function sendPlayback(frame: FrameReference, { permissions }: Extension) {
  if (!permissions.includes('readPlayback')) return
  send(frame, { longtake: 'playback', playback: playbackFor(engineStore.read()) })
}

function useAnswers(frame: FrameReference, extension: Extension, language: string) {
  useEffect(() => {
    async function answer({ request, action, values }: PanelMessage) {
      try {
        const answer = await answerPanel(extension, action, values)
        send(frame, { longtake: 'answer', request, answer })
      } catch (problem) {
        send(frame, { longtake: 'answer', request, problem: String(problem) })
      }
    }

    function hear({ source, data }: MessageEvent<PanelMessage | null>) {
      if (source !== frame.current?.contentWindow) return
      if (data?.longtake === 'request') void answer(data)
      if (data?.longtake === 'hello') {
        const { theme, accent } = settingsStore.read()
        const colours = coloursOf(theme, accent)
        const { isLight } = themeOf(theme)
        send(frame, { longtake: 'greeting', language, colours, isLight })
        sendPlayback(frame, extension)
      }
    }
    window.addEventListener('message', hear)
    return () => window.removeEventListener('message', hear)
  }, [frame, extension, language])
}

function usePlaybackNews(frame: FrameReference, extension: Extension) {
  useEffect(() => {
    let isDue = true
    let timer: ReturnType<typeof setTimeout> | undefined
    const stop = engineStore.subscribe(() => {
      if (!isDue) return
      isDue = false
      timer = setTimeout(() => {
        isDue = true
        sendPlayback(frame, extension)
      }, TELL_MILLISECONDS)
    })
    return () => {
      stop()
      clearTimeout(timer)
    }
  }, [frame, extension])
}
