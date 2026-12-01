/**
 * Finds a sync that main already holds but git does not know about.
 *
 * A squash merge keeps a sync's tree and drops upstream/main as a parent, so
 * the merge base stays at the sync before it and the next merge re-applies
 * every upstream commit since, conflicting wherever the prototype differs.
 */
import { changedPaths, mergeBase, upstreamCommitsSince } from './git.js'
import { isOverridden } from './rules.js'

const holdsCommit = (base, commit, overrides) => {
  const upstreamChanges = changedPaths(base, commit.hash).filter(
    (filePath) => !isOverridden(filePath, overrides)
  )
  if (upstreamChanges.length === 0) {
    return false
  }
  const differFromHead = new Set(changedPaths(commit.hash, 'HEAD'))
  return upstreamChanges.every((filePath) => !differFromHead.has(filePath))
}

/**
 * The newest upstream commit since the merge base whose every change HEAD
 * already holds, outside the paths overrides.json names.
 *
 * @param {object} overrides - overrides.json, parsed.
 * @returns {{ base: string, commit: { hash: string, subject: string } } | undefined}
 * the merge base and the commit HEAD already holds, or undefined when the
 * merge base is the last upstream commit HEAD holds.
 */
export const findSquashedSync = (overrides) => {
  const base = mergeBase()
  const commit = upstreamCommitsSince(base).find((candidate) =>
    holdsCommit(base, candidate, overrides)
  )
  return commit ? { base, commit } : undefined
}
