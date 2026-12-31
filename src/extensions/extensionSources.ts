import { shell } from '../bridge/shell'
import { createStore } from '../state/createStore'
import type { ExtensionManifest } from './extensionTypes'

/** What the code of a script was seen to do when it was looked through. */
export type Reach = 'files' | 'network' | 'programs' | 'surroundings'

export interface CatalogueEntry {
  manifest: ExtensionManifest
  licence: string
  reaches: Reach[]
  /** Addresses of the store. Without an icon of its own the one of the manifest stands there. */
  icon: string | null
  pictures: string[]
}

export interface Catalogue {
  entries: CatalogueEntry[]
  /** Lists by others, to look around in. */
  moreSources: { name: string; address: string }[]
  /** Those that turned out to be harmful. */
  withdrawn: { identifier: string }[]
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
  /** The store did not answer, and what is shown was kept from before. */
  isSaved: boolean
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
  isSaved: false,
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

/** Asks the store itself, for when the person looks through it. */
export async function renewCatalogue(): Promise<void> {
  try {
    const catalogue = await shell().invoke<Catalogue>('catalogue_renew')
    sourceStore.change({ catalogue, isSaved: false })
  } catch {
    sourceStore.change({ isSaved: true })
  }
}

/** What the list says of an extension, whether it is installed or not. */
export function listedAs(catalogue: Catalogue | null, identifier: string) {
  return catalogue?.entries.find((entry) => entry.manifest.identifier === identifier)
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
    // The list was renewed on the way.
    await readCatalogue()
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
