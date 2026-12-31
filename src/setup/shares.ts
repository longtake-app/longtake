import configuration from '../../config/setup.json'
import type { Progress, Step } from './setupTypes'

const { engineShare, engineAddingShare } = configuration.movement
const BYTES_OF_A_MEGABYTE = 1024 * 1024

/** What is left for the program itself when mpv is put in as well. */
export const ownShare = 1 - engineShare - engineAddingShare

/** Where the steps of putting the program in begin and end. */
const places: Partial<Record<Step, [number, number]>> = {
  preparing: [0, 0.15],
  copying: [0.15, 1],
}

/** Which share of the whole is done. mpv is far larger than the program, so most of it is its. */
export function shareOfWhole({ step, share }: Progress, addsEngine: boolean): number {
  const own = addsEngine ? ownShare : 1
  if (step === 'engineFetching') return own + share * engineShare
  if (step === 'engineAdding') return own + engineShare
  if (step === 'finishing') return 1
  const [begin, end] = places[step] ?? [0, 0]
  return (begin + share * (end - begin)) * own
}

export function megabytes(bytes: number): string {
  return (bytes / BYTES_OF_A_MEGABYTE).toFixed(1)
}
