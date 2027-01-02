import { readPass, type Pass } from './channel'

/** For this tab only, and gone with it. The program forgets it when it is closed. */
const KEPT_AS = 'longtake-pass'

export const keptPass = (): Pass | null => readPass(sessionStorage.getItem(KEPT_AS) ?? '')

export function keepPass(text: string | null): void {
  if (text) sessionStorage.setItem(KEPT_AS, text)
  else sessionStorage.removeItem(KEPT_AS)
}

/** Takes the code out of the address, so that it stays in no history and no shared link. */
export function takeCode(): Pass | null {
  const code = readPass(location.hash.slice(1))
  if (location.hash) history.replaceState(null, '', location.pathname + location.search)
  return code
}
