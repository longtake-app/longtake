import interfaceConfiguration from '../../config/interface.json'

const { addressKinds } = interfaceConfiguration

/**
 * An address that can be played, or null. Only the kinds of the configuration: mpv knows others
 * that open files or build filters out of a text somebody was sent.
 */
export function readAddress(text: string): string | null {
  const trimmed = text.trim()
  if (/\s/.test(trimmed)) return null
  const whole = /^[a-z][a-z0-9+.-]*:/i.test(trimmed) ? trimmed : `https://${trimmed}`
  try {
    const { protocol, hostname, href } = new URL(whole)
    const isPlace = hostname.includes('.') || hostname === 'localhost' || hostname.startsWith('[')
    return addressKinds.includes(protocol.slice(0, -1)) && isPlace ? href : null
  } catch {
    return null
  }
}
