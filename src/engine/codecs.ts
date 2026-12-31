import codecs from '../../config/codec-names.json'
import type { Track } from './engineTypes'

const names: Record<string, string> = codecs.names
/** Every way of writing plain samples has a codec name of its own: pcm_s16le, pcm_s24le. */
const PLAIN_SAMPLES = 'pcm'

const family = (codec: string) => (codec.startsWith(PLAIN_SAMPLES) ? PLAIN_SAMPLES : codec)

/** Atmos and the better kinds of DTS hide behind the codec, in its profile. */
const profileOf = ({ 'codec-profile': profile }: Track) =>
  codecs.profiles.find(({ contains }) => profile?.includes(contains))

/** What people call it, not what the decoder does. */
export function codecName(track: Track): string | null {
  const { codec } = track
  if (!codec) return null
  return profileOf(track)?.name ?? names[family(codec)] ?? codec.toUpperCase()
}

/** Nothing of the sound was thrown away to make it smaller. */
export function isLossless(track: Track): boolean {
  const isCodec = codecs.lossless.includes(family(track.codec ?? ''))
  return isCodec || (profileOf(track)?.isLossless ?? false)
}
