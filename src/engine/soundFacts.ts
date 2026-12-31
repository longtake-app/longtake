import { codecName } from './codecs'
import type { AudioParameters, Track } from './engineTypes'
import { rounded } from '../text/numbers'

const CHANNEL_NAMES: Record<number, string> = { 1: '1.0', 2: '2.0', 6: '5.1', 8: '7.1' }

export function channelName(count: number | undefined): string | null {
  return count ? (CHANNEL_NAMES[count] ?? `${count}`) : null
}

/** "FLAC 5.1", short enough for the controls. Two channels are what everybody expects. */
export function soundName(track: Track | undefined): string | null {
  const name = track && codecName(track)
  if (!name) return null
  const channels = track['demux-channel-count'] ?? 0
  return channels > 2 ? `${name} ${channelName(channels)}` : name
}

/** "48 kHz" */
export function sampleRateName(sound: AudioParameters | null): string | null {
  return sound?.samplerate ? `${rounded(sound.samplerate / 1000, 1)} kHz` : null
}

const MEGA = 1_000_000
const KILO = 1000

/** Films are told in Mbps and sound in kbps, whatever they come to. */
export function bitRateName(bits: number | null): string | null {
  if (!bits) return null
  return bits >= MEGA ? `${rounded(bits / MEGA, 1)} Mbps` : `${Math.round(bits / KILO)} kbps`
}
