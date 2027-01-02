import { Smartphone } from 'lucide-react'

import { page as phoneConfiguration } from '../../config/phone.json'
import { shell } from '../bridge/shell'
import { engineStore } from '../engine/engineStore'
import { tell } from '../feedback/feedbackStore'
import { say } from '../language/words'
import { settingsStore } from '../settings/settingsStore'
import { createStore } from '../state/createStore'
import { styleStore } from '../subtitles/subtitleStyleStore'
import { historyStore } from '../welcome/historyStore'
import { viewStore } from '../window/viewStore'
import { obey } from './phoneOrders'
import { sceneNow } from './phoneScene'
import type { Order, Phone, PhoneCode, Scene } from './phoneTypes'

const { positionSeconds, driftSeconds, tellMilliseconds, renewsBeforeSeconds } = phoneConfiguration

interface Phones {
  phones: Phone[]
  /** The code that is on the screen. */
  code: PhoneCode | null
  isOpening: boolean
  hasFailed: boolean
}

export const phoneStore = createStore<Phones>({
  phones: [],
  code: null,
  isOpening: false,
  hasFailed: false,
})

let renewing: ReturnType<typeof setTimeout> | undefined
/** A code that was asked for and is not wanted any more when it comes is put away at once. */
let isWanted = false

/** A code is worth something for two minutes. While somebody looks at it, the next one follows. */
export async function showCode(): Promise<void> {
  clearTimeout(renewing)
  isWanted = true
  phoneStore.change({ isOpening: true, hasFailed: false })
  try {
    const code = await shell().invoke<PhoneCode>('phone_show')
    if (!isWanted) return await hideCode()
    phoneStore.change({ code })
    renewing = setTimeout(() => void showCode(), (code.seconds - renewsBeforeSeconds) * 1000)
    last = null
    look()
  } catch (problem) {
    console.warn(problem)
    phoneStore.change({ code: null, hasFailed: true })
  } finally {
    phoneStore.change({ isOpening: false })
  }
}

export async function hideCode(): Promise<void> {
  clearTimeout(renewing)
  isWanted = false
  phoneStore.change({ code: null })
  await shell().invoke('phone_hide')
}

export const removePhone = (number: number) => shell().invoke('phone_remove', { number })

export async function endPhones(): Promise<void> {
  await hideCode()
  await shell().invoke('phone_end')
}

function hear(phones: Phone[]): void {
  const before = phoneStore.read().phones
  const isNew = phones.some(({ number }) => !before.some((each) => each.number === number))
  phoneStore.change({ phones })
  if (!isNew) return
  // The code let it in, and is used up.
  void hideCode()
  tell(say('phone.joined'), { icon: Smartphone })
  last = null
  look()
}

let last: { scene: Scene; at: number } | null = null
let waiting: ReturnType<typeof setTimeout> | undefined

/** Where the phone believes the film to be: it counts on by itself. */
function believed({ scene: { film }, at }: NonNullable<typeof last>): number {
  if (!film || film.isPaused || film.isWaiting) return film?.position ?? 0
  return film.position + ((performance.now() - at) / 1000) * film.speed
}

const withoutPosition = (scene: Scene) =>
  JSON.stringify({ ...scene, film: scene.film && { ...scene.film, position: 0 } })

/** Says something only when there is something new, or when the phone counts wrongly. */
function look(): void {
  waiting = undefined
  const { phones, code } = phoneStore.read()
  if (phones.length === 0 && !code) return
  const scene = sceneNow()
  const now = performance.now()
  const isSame = last !== null && withoutPosition(last.scene) === withoutPosition(scene)
  const drift = last && scene.film ? Math.abs(believed(last) - scene.film.position) : 0
  const isFresh = last !== null && now - last.at < positionSeconds * 1000
  if (isSame && drift < driftSeconds && isFresh) return
  last = { scene, at: now }
  void shell().invoke('phone_tell', { scene })
}

function lookSoon(): void {
  waiting ??= setTimeout(look, tellMilliseconds)
}

export async function followPhones(): Promise<void> {
  await shell().listen<Phone[]>('phone-news', hear)
  await shell().listen<Order>('phone-order', obey)
  for (const store of [engineStore, settingsStore, viewStore, historyStore, styleStore]) {
    store.subscribe(lookSoon)
  }
}
