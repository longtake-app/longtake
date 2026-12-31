import { shell } from '../bridge/shell'
import { createStore } from '../state/createStore'

export interface ProgramFacts {
  version: string
  /** It was installed, so a new version of it can be put in. */
  renewsItself: boolean
  engine: string | null
  personalConfiguration: string | null
  /** Lets mpv blur the film behind an open panel. */
  panelShader: string | null
  /** yt-dlp is there, with which mpv plays what stands on a website. */
  readsWebsites: boolean
  fileKinds: { video: string[]; audio: string[]; subtitles: string[] }
}

export const programStore = createStore<ProgramFacts & { isKnown: boolean }>({
  version: '',
  renewsItself: false,
  engine: null,
  personalConfiguration: null,
  panelShader: null,
  readsWebsites: true,
  fileKinds: { video: [], audio: [], subtitles: [] },
  isKnown: false,
})

export async function readProgramFacts(): Promise<void> {
  programStore.change({ ...(await shell().invoke<ProgramFacts>('program_facts')), isKnown: true })
}
