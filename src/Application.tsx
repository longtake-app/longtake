import { AnimatePresence, MotionConfig, motion } from 'motion/react'

import { TooltipLayer } from './components/TooltipLayer'
import { engineStore } from './engine/engineStore'
import { FeedbackBubble } from './feedback/FeedbackBubble'
import { ShortcutSheet } from './keyboard/ShortcutSheet'
import { useKeyboard } from './keyboard/useKeyboard'
import { leaving } from './movement/movement'
import { SidePanel } from './panels/SidePanel'
import { PreviewBeside } from './subtitles/PreviewBeside'
import { Player } from './player/Player'
import { settingsStore } from './settings/settingsStore'
import { useAppearance } from './settings/useAppearance'
import { WelcomePage } from './welcome/WelcomePage'
import { DropTarget } from './window/DropTarget'
import { EngineNotice } from './window/EngineNotice'
import { OpeningScene } from './window/OpeningScene'
import { presenceStore } from './window/presence'
import { TitleBar } from './window/TitleBar'
import { usePastedAddress } from './window/usePastedAddress'
import { useNoBrowser } from './window/useNoBrowser'
import { viewStore } from './window/viewStore'

const reducedMotion = { automatic: 'user', full: 'never', reduced: 'always' } as const

export function Application() {
  const chosenMotion = settingsStore.use((settings) => settings.motion)
  const isPlaying = engineStore.use((engine) => engine.isRunning && !engine.isStarting)
  const isPaused = engineStore.use((engine) => engine.isPaused || engine.isAtEnd)
  const isAwake = presenceStore.use((presence) => presence.isAwake)
  const isPanelOpen = viewStore.use((view) => view.panel !== null)
  useAppearance()
  useKeyboard()
  useNoBrowser()
  usePastedAddress()
  return (
    <MotionConfig reducedMotion={reducedMotion[chosenMotion]}>
      <AnimatePresence initial={false}>
        {isPlaying && (
          <motion.div key="player" {...leaving}>
            <Player />
          </motion.div>
        )}
      </AnimatePresence>
      {!isPlaying && <WelcomePage />}
      <OpeningScene />
      <EngineNotice />
      <TitleBar isShown={!isPlaying || isAwake || isPaused || isPanelOpen} />
      <PreviewBeside />
      <SidePanel />
      <FeedbackBubble />
      <ShortcutSheet />
      <DropTarget />
      <TooltipLayer />
    </MotionConfig>
  )
}
