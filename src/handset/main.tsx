import '@fontsource-variable/anuphan'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

import { loadLanguage } from '../language/words'
import '../styles/tokens.css'
import '../styles/base.css'
import { Handset } from './Handset'
import './handset.css'
import { beginHandset } from './handsetStore'

const wishes = new URLSearchParams(location.search)

/** The program only has the real one. The website has a phone beside its player. */
async function chooseLine() {
  if (import.meta.env.DEV && wishes.has('pretend'))
    return (await import('../../development/pretendedLine')).pretendLine
  if (import.meta.env.PROD && import.meta.env.MODE !== 'demonstration') return undefined
  if (!wishes.has('remote')) return undefined
  const { waitForSight } = await import('../../development/waitForSight')
  await waitForSight()
  return (await import('../../development/remoteLine')).remoteLine
}

async function begin() {
  const line = await chooseLine()
  await loadLanguage()
  beginHandset(line)
  const place = document.getElementById('application')
  if (!place) throw new Error('phone.html has no place for the page')
  createRoot(place).render(
    <StrictMode>
      <Handset />
    </StrictMode>,
  )
}

void begin()
