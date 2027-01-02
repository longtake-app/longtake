/**
 * Whether branches and commits are named as CONTRIBUTING.md says:
 * `node development/checkContribution.mjs` looks at this branch and at what only it has. On GitHub
 * the names come from the environment: `BRANCH`, `TITLE` of a pull request, and `RANGE` of commits.
 */
import { spawnSync } from 'node:child_process'
import { env } from 'node:process'

import { problemsOfBranch, problemsOfMessage, problemsOfTitle } from './contribution.mjs'

const SHARED = 'origin/main'
const RULES = 'development/contributionRules.json'
const SEPARATOR = '\u0000'

function git(...words) {
  const { status, stdout } = spawnSync('git', words, { encoding: 'utf8' })
  return status === 0 ? stdout.trim() : null
}

/** Older ones were named before there was a rule. Nothing for a copy that knows only a part. */
function messagesOf(range) {
  const began = git('log', '--diff-filter=A', '--format=%H', '--', RULES)?.split('\n').at(-1)
  if (!began) return []
  const found = git('log', '--no-merges', `--format=%B%x00`, range, `^${began}^`) ?? ''
  return found
    .split(SEPARATOR)
    .map((message) => message.trim())
    .filter(Boolean)
}

const isOnGitHub = Boolean(env.BRANCH || env.TITLE || env.RANGE)
const branch = isOnGitHub ? env.BRANCH : git('branch', '--show-current')
const range = isOnGitHub ? env.RANGE : `${SHARED}..HEAD`

const wrong = [
  ...(branch ? problemsOfBranch(branch).map((each) => `branch "${branch}": ${each}`) : []),
  ...(env.TITLE ? problemsOfTitle(env.TITLE).map((each) => `title "${env.TITLE}": ${each}`) : []),
  ...(range ? messagesOf(range) : []).flatMap((message) =>
    problemsOfMessage(message).map((each) => `commit "${message.split('\n')[0]}": ${each}`),
  ),
]
if (wrong.length > 0) {
  console.log(`A name should be like this (CONTRIBUTING.md):\n  ${wrong.join('\n  ')}`)
  process.exitCode = 1
} else console.log('the branch and its commits are named as CONTRIBUTING.md says')
