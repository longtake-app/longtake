import '@fontsource-variable/anuphan'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

import { Application } from './Application'
import { followCast } from './cast/castStore'
import { connectShell, shell } from './bridge/shell'
import { followEngine } from './engine/engineStore'
import { followScreen } from './engine/trueHdr'
import { readExtensions } from './extensions/extensionStore'
import { followWithdrawn } from './extensions/withdrawn'
import { readProgramFacts } from './settings/programStore'
import { loadLanguage } from './language/words'
import { followPhones } from './phone/phoneStore'
import { careForUpdates } from './settings/careForUpdates'
import { followProgramUpdate } from './settings/programUpdate'
import { readSettings } from './settings/settingsStore'
import { followMenuBar } from './window/menuBar'
import './styles/tokens.css'
import './styles/base.css'

async function begin() {
  await connectShell()
  await followEngine()
  await followProgramUpdate()
  await followScreen()
  await followCast()
  await followPhones()
  await followMenuBar()
  await Promise.all([readSettings(), readProgramFacts(), readExtensions()])
  await loadLanguage()
  followWithdrawn()
  const place = document.getElementById('application')
  if (!place) throw new Error('index.html has no place for the application')
  createRoot(place).render(
    <StrictMode>
      <Application />
    </StrictMode>,
  )
  await shell().invoke('page_ready')
  await careForUpdates()
}

void begin()
