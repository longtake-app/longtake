import { shell } from '../bridge/shell'
import { createStore } from '../state/createStore'
import type { ExtensionManifest } from './extensionTypes'

export interface CatalogueEntry {
  manifest: ExtensionManifest
  licence: string
}

export interface Catalogue {
  entries: CatalogueEntry[]
  /** Lists by others, to look around in. */
  moreSources: { name: string; address: string }[]
}

export interface Updates {
  /** The version that is to be had, by the identifier of the extension. */
  versions: Record<string, string>
  problems: Record<string, string>
}

/** Something that lies ready and waits for the person's answer. */
export interface Candidate {
  source: string
  manifest: ExtensionManifest
  /** What else could be taken from the same project. */
  choices: string[]
  /** The project on GitHub it was chosen from. */
  project?: string
  /** The one of the choices that lies ready. Null for the first. */
  chosen?: string | null
}

interface Sources {
  catalogue: Catalogue | null
  /** Null until the person asks: nothing goes out to the network by itself. */
  updates: Updates | null
  isChecking: boolean
  /** What is being fetched: an identifier or an address. */
  fetching: string | null
  candidate: Candidate | null
  problem: string | null
}

const atFirst: Sources = {
  catalogue: null,
  updates: null,
  isChecking: false,
  fetching: null,
  candidate: null,
  problem: null,
}

export const sourceStore = createStore<Sources>(atFirst)

export async function readCatalogue(): Promise<void> {
  sourceStore.change({ catalogue: await shell().invoke<Catalogue>('catalogue_read') })
}

/** One at a time: a second one fetched would take the place of the first. */
async function offer(name: string, fetch: () => Promise<Candidate>): Promise<void> {
  if (sourceStore.read().fetching !== null) return
  sourceStore.change({ fetching: name, problem: null })
  try {
    sourceStore.change({ candidate: await fetch() })
  } catch (reason) {
    // Fetching cleared away what lay ready before.
    sourceStore.change({ candidate: null, problem: String(reason) })
  } finally {
    sourceStore.change({ fetching: null })
  }
}

/** A folder or a packed file of the person's own. */
export function offerFile(source: string): Promise<void> {
  return offer(source, async () => {
    const manifest = await shell().invoke<ExtensionManifest>('extension_inspect', { source })
    return { source, manifest, choices: [] }
  })
}

export function offerListed(identifier: string): Promise<void> {
  return offer(identifier, () => shell().invoke('catalogue_fetch', { identifier }))
}

export function offerProject(address: string, file: string | null = null): Promise<void> {
  return offer(address, async () => {
    const candidate = await shell().invoke<Candidate>('github_fetch', { address, file })
    return { ...candidate, project: address, chosen: file }
  })
}

export function fetchUpdate(identifier: string): Promise<Candidate> {
  return shell().invoke<Candidate>('extension_fetch_update', { identifier })
}

export function offerUpdate(identifier: string): Promise<void> {
  return offer(identifier, async () => ({ ...(await fetchUpdate(identifier)), choices: [] }))
}

export function closeCandidate(): void {
  sourceStore.change({ candidate: null })
}

export async function checkUpdates(): Promise<void> {
  sourceStore.change({ isChecking: true, problem: null })
  try {
    sourceStore.change({ updates: await shell().invoke<Updates>('extension_updates') })
  } catch (reason) {
    sourceStore.change({ problem: String(reason) })
  } finally {
    sourceStore.change({ isChecking: false })
  }
}

/** It was put in or taken out, so what was found about it is no longer true. */
export function forgetUpdate(identifier: string): void {
  const { updates } = sourceStore.read()
  if (!updates) return
  const without = (all: Record<string, string>) =>
    Object.fromEntries(Object.entries(all).filter(([name]) => name !== identifier))
  sourceStore.change({
    updates: { versions: without(updates.versions), problems: without(updates.problems) },
  })
}

export function openWebsite(address: string): Promise<void> {
  return shell().invoke('website_open', { address })
}
