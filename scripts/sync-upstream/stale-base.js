/**
 * Finds a sync that main already holds but git does not know about.
 *
 * A squash merge keeps a sync's tree and drops upstream/main as a parent, so
 * the merge base stays at the sync before it and the next merge re-applies
 * every upstream commit since, conflicting wherever the prototype differs.
 */
import { changedPaths, mergeBase, upstreamCommitsSince } from './git.js'
import { isOverridden } from './rules.js'

const HELD_SHARE = 0.95

const compareWithHead = (base, commit, overrides) => {
  const notOverridden = (filePath) => !isOverridden(filePath, overrides)
  const upstreamChanges = changedPaths(base, commit.hash).filter(notOverridden)
  const ownChanges = changedPaths(`${commit.hash}^`, commit.hash).filter(
    notOverridden
  )
  const differFromHead = new Set(changedPaths(commit.hash, 'HEAD'))
  return {
    upstreamChanges,
    ownChanges,
    differing: upstreamChanges.filter((filePath) =>
      differFromHead.has(filePath)
    )
  }
}

const headHolds = ({ upstreamChanges, ownChanges, differing }) =>
  upstreamChanges.length > 0 &&
  upstreamChanges.length - differing.length >=
    HELD_SHARE * upstreamChanges.length &&
  ownChanges.every((filePath) => !differing.includes(filePath))

/**
 * The newest upstream commit since the merge base that HEAD already holds:
 * HEAD matches every path the commit itself changed, and at least 95% of
 * the paths changed since the merge base, outside the paths overrides.json
 * names.
 *
 * @param {object} overrides - overrides.json, parsed.
 * @returns {{ base: string, commit: { hash: string, subject: string }, differing: string[] } | undefined}
 * the merge base, the commit HEAD already holds and the paths it changed
 * that HEAD differs in; undefined when HEAD holds no upstream commit past
 * the merge base.
 */
export const findSquashedSync = (overrides) => {
  const base = mergeBase()
  for (const commit of upstreamCommitsSince(base)) {
    const comparison = compareWithHead(base, commit, overrides)
    if (headHolds(comparison)) {
      return { base, commit, differing: comparison.differing }
    }
  }
  return undefined
}
