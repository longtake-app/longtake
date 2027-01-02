/** What is wrong with the name of a branch or a commit, by `contributionRules.json`. */
import rules from './contributionRules.json' with { type: 'json' }

const KINDS = Object.keys(rules.kinds)
const capital = (word) => word[0].toUpperCase() + word.slice(1)
const TITLE = new RegExp(`^(?:${KINDS.map(capital).join('|')}): (.+)$`)
/** A release has a number instead of a kind, and the checks on GitHub know it by this. */
const RELEASE = /^Version \d+\.\d+\.\d+(?:-[\w.]+)?: (.+)$/
const BRANCH = new RegExp(`^(?:${KINDS.join('|')})/[a-z0-9]+(?:-[a-z0-9]+)*$`)
/** What git and GitHub write by themselves. */
const BY_ITSELF = /^(?:Merge |Revert ")/

export function problemsOfTitle(title) {
  if (BY_ITSELF.test(title)) return []
  const words = (TITLE.exec(title) ?? RELEASE.exec(title))?.[1]
  if (!words) return [`begins with one of: ${KINDS.map(capital).join(', ')}, and ": "`]
  const isRelease = RELEASE.test(title)
  return [
    title.length > rules.longestTitle && `is longer than ${rules.longestTitle} characters`,
    !isRelease && /^\p{Ll}/u.test(words) && 'goes on with a capital letter after the kind',
    /[.,;:]$/.test(words) && 'ends without a full stop',
  ].filter(Boolean)
}

/** The line below the title stays empty, or git takes both for the title. */
export function problemsOfMessage(message) {
  const [title, second] = message.split('\n')
  const isGlued = second ? ['has an empty line below its title'] : []
  return [...problemsOfTitle(title), ...isGlued]
}

export function problemsOfBranch(name) {
  if (rules.freeBranches.includes(name)) return []
  return [
    !BRANCH.test(name) && `is one of ${KINDS.join(', ')}, then "/" and small-words-with-hyphens`,
    name.length > rules.longestBranch && `is longer than ${rules.longestBranch} characters`,
  ].filter(Boolean)
}
