import { useEffect, useRef, type RefObject } from 'react'

import { shell } from '../bridge/shell'
import { engineStore } from '../engine/engineStore'
import { chooseWords, useWords } from '../language/words'
import { coloursOf, themeOf } from '../settings/appearance'
import { settingsStore } from '../settings/settingsStore'
import styles from './ExtensionFrame.module.css'
import type { Extension } from './extensionTypes'
import { enterPage, hearReply } from './livingPages'
import { answerPanel, playbackFor } from './panelRequests'

interface PanelMessage {
  longtake?: string
  request?: number
  action?: unknown
  values?: unknown
  question?: unknown
  answer?: unknown
}

/** Often enough for a clock, seldom enough to cost nothing. */
const TELL_MILLISECONDS = 250

interface ExtensionFrameProperties {
  extension: Extension
  /** Drawn over the film instead of in the side panel. It hears no pointer there. */
  isOverlay?: boolean
}

/**
 * A page of an extension, shut in: it has no way to the engine, the disk or this page, and speaks
 * through messages that `answerPanel` checks.
 */
export function ExtensionFrame({ extension, isOverlay = false }: ExtensionFrameProperties) {
  const { language } = useWords()
  const theme = settingsStore.use((settings) => settings.theme)
  const frame = useRef<HTMLIFrameElement>(null)
  usePlaybackNews(frame, extension)
  useAnswers(frame, extension, language)
  usePresence(frame, extension, isOverlay)
  const file = isOverlay ? extension.overlay : extension.files[0]
  return (
    <iframe
      ref={frame}
      className={isOverlay ? styles.overlay : styles.frame}
      title={chooseWords(extension.name, language)}
      sandbox="allow-scripts allow-forms"
      // A frame of another colour scheme than its page would get a background of its own.
      style={{ colorScheme: themeOf(theme).isLight ? 'light' : 'dark' }}
      src={shell().panelAddress(`${extension.identifier}/${file}`)}
    />
  )
}

type FrameReference = RefObject<HTMLIFrameElement | null>

function send(frame: FrameReference, message: object) {
  // The frame has no origin of its own to name; what is sent holds nothing secret.
  frame.current?.contentWindow?.postMessage(message, '*')
}

function sendPlayback(frame: FrameReference, { permissions }: Extension) {
  if (!permissions.includes('readPlayback')) return
  send(frame, { longtake: 'playback', playback: playbackFor(engineStore.read()) })
}

function usePresence(frame: FrameReference, { identifier }: Extension, hasFilm: boolean) {
  useEffect(
    () => enterPage({ identifier, hasFilm, send: (message) => send(frame, message) }),
    [frame, identifier, hasFilm],
  )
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
      if (data?.longtake === 'reply') hearReply(data.question, data.answer)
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
