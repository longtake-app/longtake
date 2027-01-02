/**
 * Writes the number of a text behind it with characters that nobody sees and no font draws: they
 * exist for mathematics, and letters are joined beside them as at the end of any word.
 */
const DIGITS = ['\u2061', '\u2062', '\u2063', '\u2064']
const BEGIN = '\u2060'
const LENGTH = 6
const HIDDEN = new RegExp(`${BEGIN}([${DIGITS.join('')}]{${LENGTH}})`, 'g')

export function hideName(number: number): string {
  const digits = number.toString(DIGITS.length).padStart(LENGTH, '0')
  return BEGIN + [...digits].map((digit) => DIGITS[Number(digit)]).join('')
}

export function namesHidden<Name extends string>(text: string, names: readonly Name[]): Name[] {
  return [...text.matchAll(HIDDEN)].flatMap(([, written = '']) => {
    const digits = [...written].map((character) => DIGITS.indexOf(character)).join('')
    return names[Number.parseInt(digits, DIGITS.length)] ?? []
  })
}

export const withoutNames = (text: string) => text.replace(HIDDEN, '')
