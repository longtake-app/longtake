import configuration from '../../config/subtitle-style.json'
import { shell } from '../bridge/shell'
import { command } from '../engine/playback'
import { changeSettings, settingsStore } from '../settings/settingsStore'
import { createStore } from '../state/createStore'
import {
  changedValues,
  readStyle,
  valuesFor,
  type EngineValues,
  type SubtitleStyle,
} from './subtitleStyle'

interface Styles {
  /** What mpv began with: the person's mpv.conf, or mpv's own values. */
  first: EngineValues | null
  /** What mpv was given last. */
  current: EngineValues
}

export const styleStore = createStore<Styles>({ first: null, current: {} })

const names = Object.values(configuration.properties)

async function readEngine(): Promise<EngineValues> {
  const ask = (name: string) =>
    shell().invoke<string>('engine_command', { command: ['get_property', name] })
  const values = await Promise.all(names.map((name) => ask(name).catch(() => null)))
  return Object.fromEntries(names.map((name, place) => [name, values[place] ?? '']))
}

/** The chosen style on top of what mpv began with. */
export function styleOf(first: EngineValues, chosen: Partial<SubtitleStyle>): SubtitleStyle {
  return { ...readStyle(first), ...chosen }
}

function give(values: EngineValues) {
  const { current } = styleStore.read()
  for (const [name, value] of Object.entries(changedValues(current, values))) {
    void command('set_property', name, value)
  }
  styleStore.change({ current: { ...current, ...values } })
}

/** With every engine that starts: remembers what it brought, then puts the chosen style on. */
export async function beginStyle(): Promise<void> {
  const first = await readEngine()
  styleStore.change({ first, current: first })
  const chosen = settingsStore.read().subtitleStyle
  give(valuesFor(first, chosen))
}

export function changeStyle(changes: Partial<SubtitleStyle>): void {
  const { first } = styleStore.read()
  if (!first) return
  const chosen = { ...settingsStore.read().subtitleStyle, ...changes }
  give(valuesFor(first, chosen))
  void changeSettings({ subtitleStyle: chosen })
}

/** Back to what mpv.conf says, to the letter. */
export function forgetStyle(): void {
  const { first } = styleStore.read()
  if (first) give(first)
  void changeSettings({ subtitleStyle: {} })
}
