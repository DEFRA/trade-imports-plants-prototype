/**
 * Builds the markdown summary for a sync run. Pure string building - no git,
 * no filesystem - so the PR body and the dry-run report come from the same
 * function.
 */

const listOrNone = (items) =>
  items.length > 0 ? items.map((item) => `- ${item}`).join('\n') : '- none'

const checkLine = ({ name, passed, detail }) =>
  `- ${passed ? '✅' : '❌'} ${name}${detail ? ` - ${detail}` : ''}`

/**
 * The prototype-owned services the real service now has too, each named
 * once, from the rules the sync applied.
 *
 * @param {Array<{ rule: string, service?: string }>} [appliedRules]
 * @returns {string[]} the service names, in the order first met.
 */
export const arrivedServices = (appliedRules = []) => [
  ...new Set(
    appliedRules
      .filter(({ rule }) => rule === 'service-arrived')
      .map(({ service }) => service)
  )
]

/** The maintainer's instruction for one service the real service now has. */
export const serviceArrivedLine = (service) => {
  const folder = `src/server/app/services/${service}`
  return (
    `\`${service}\`: the real plants service now has \`${folder}/\`. ` +
    'The prototype kept its own copy for now. Retire it: ' +
    `run \`npm run designer:service -- retire ${service}\` on a maintain/ branch, ` +
    `then take the real one with \`git checkout upstream/main -- ${folder}\`, ` +
    'and check every page that used the prototype one.'
  )
}

/** How every sync pull request must be merged, said in its body. */
export const MERGE_METHOD_LINE =
  '**Merge this pull request with "Create a merge commit", never "Squash and merge".** ' +
  'A squash merge drops upstream/main as a parent, so the next sync merges every upstream commit since the one before again, and conflicts.'

const shortHash = (hash) => hash.slice(0, 'abcdef1'.length)

/**
 * The report for a sync refused because main holds an upstream commit that
 * git does not know is merged.
 *
 * @param {object} found - what `findSquashedSync` found.
 * @param {string} found.base - the merge base git has.
 * @param {{ hash: string, subject: string }} found.commit - the upstream
 * commit main already holds.
 * @param {string[]} [found.differing] - the paths that commit changed that
 * main differs in, outside overrides.json.
 * @returns {string} the markdown report, with the steps that put it right.
 */
export const staleBaseSummary = ({ base, commit, differing = [] }) =>
  [
    '# Upstream sync refused',
    '',
    `main already holds upstream \`${shortHash(commit.hash)}\` (${commit.subject}), ` +
      `but git's merge base with upstream/main is still \`${shortHash(base)}\`. ` +
      'A sync pull request was squash merged, which drops the merge parent, ' +
      `so this sync would merge every upstream commit since \`${shortHash(base)}\` again and conflict.`,
    '',
    '## Paths main differs in',
    '',
    `The paths \`${shortHash(commit.hash)}\` changed, outside overrides.json, that main does not match:`,
    '',
    listOrNone(differing.map((filePath) => `\`${filePath}\``)),
    '',
    '## Put it right',
    '',
    `1. Check each path above, and each \`patched\` path in overrides.json, with \`git diff ${shortHash(commit.hash)} main -- <path>\`. ` +
      'It should show only a prototype change, never an upstream change main is missing.',
    "2. On a `chore/` branch from main, record the commit as merged, taking main's tree unchanged:",
    '',
    '   ```bash',
    `   git merge -s ours ${commit.hash} -m "chore: record upstream ${shortHash(commit.hash)} as merged"`,
    '   ```',
    '',
    '3. Merge that branch with "Create a merge commit", then run the sync again.',
    ''
  ].join('\n')

export const buildSummary = ({
  branch,
  mergedCommits,
  appliedRules,
  conflictedPaths,
  checks,
  merged
}) => {
  const lines = [
    `# Upstream sync - ${branch}`,
    '',
    merged
      ? 'upstream/main was already merged. Nothing to do.'
      : `Merged ${mergedCommits.length} upstream commit(s).`,
    ''
  ]

  if (!merged) {
    lines.push(MERGE_METHOD_LINE, '')
    const arrived = arrivedServices(appliedRules)
    if (arrived.length > 0) {
      lines.push(
        '## Real services that arrived',
        listOrNone(arrived.map(serviceArrivedLine)),
        ''
      )
    }
    lines.push(
      '## Upstream commits merged',
      listOrNone(
        mergedCommits.map(({ hash, subject }) => `\`${hash}\` ${subject}`)
      ),
      '',
      '## Rules applied',
      listOrNone(
        appliedRules.map(({ path, rule }) => `\`${path}\` -> ${rule}`)
      ),
      '',
      '## Conflicts',
      conflictedPaths.length > 0
        ? listOrNone(conflictedPaths)
        : '- none - the merge resolved cleanly',
      '',
      '## Checks',
      listOrNone(checks.map(checkLine))
    )
  }

  return lines.join('\n') + '\n'
}

export const allChecksPassed = (checks) => checks.every((check) => check.passed)

export const NEEDS_PERSON_LABEL = 'needs-person'

/**
 * Whether the PR needs a person: the same condition that makes it a draft.
 * A clean sync (no conflicts, every check passed, no real service arrived
 * over a prototype-owned one) gets no label and opens ready for review;
 * anything else is flagged for a person to finish.
 */
export const pullRequestDecision = ({
  conflictedPaths,
  checks,
  arrivedServices: arrived = []
}) => {
  const draft =
    conflictedPaths.length > 0 || !allChecksPassed(checks) || arrived.length > 0
  return { draft, label: draft ? NEEDS_PERSON_LABEL : undefined }
}
