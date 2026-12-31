import '@fontsource-variable/anuphan'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

import { connectShell, shell } from '../bridge/shell'
import '../styles/tokens.css'
import '../styles/base.css'
import { followWindows } from './followWindows'
import { setupStore } from './setupStore'
import { SetupWindow } from './SetupWindow'
import { firstLanguage } from './setupWords'
import { followProgress, readFacts } from './work'

async function begin() {
  followWindows()
  await connectShell('setup')
  await followProgress()
  const { language } = await readFacts()
  setupStore.change({ language: firstLanguage(language) })
  const place = document.getElementById('application')
  if (!place) throw new Error('setup.html has no place for the window')
  createRoot(place).render(
    <StrictMode>
      <SetupWindow />
    </StrictMode>,
  )
  await shell().invoke('setup_ready')
}

void begin()
