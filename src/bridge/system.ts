/** Which system the program runs on. In a browser it is shown as on Windows, whatever that is. */
let isOnMac = false

export const isMac = (): boolean => isOnMac

/** Called once, before anything is drawn. */
export function learnSystem(userAgent: string): void {
  isOnMac = userAgent.includes('Macintosh')
}
