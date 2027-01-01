import interfaceConfiguration from '../../config/interface.json'

const { settleMilliseconds, tries, pauseMilliseconds, glowMilliseconds } =
  interfaceConfiguration.pointing
const NAMES = 'aside :is(h3, strong, small, button, span, legend)'

const rest = (milliseconds: number) => new Promise((resolve) => setTimeout(resolve, milliseconds))

function find(label: string): HTMLElement | undefined {
  const all = [...document.querySelectorAll<HTMLElement>(NAMES)]
  return all.find((each) => each.textContent?.trim() === label && each.offsetWidth > 0)
}

/** Brings a setting into sight by its name, and lets it light up for a moment. */
export async function pointTo(label: string): Promise<void> {
  // The page before it is still leaving.
  await rest(settleMilliseconds)
  for (let count = 0; count < tries; count += 1) {
    const found = find(label)
    if (found) {
      const isStill = document.documentElement.dataset.motion === 'reduced'
      found.scrollIntoView({ block: 'center', behavior: isStill ? 'auto' : 'smooth' })
      const lit = { color: 'var(--accent-text)', textShadow: '0 0 18px var(--accent)' }
      found.animate?.([lit, lit, {}], { duration: glowMilliseconds, easing: 'ease-out' })
      return
    }
    await rest(pauseMilliseconds)
  }
}
