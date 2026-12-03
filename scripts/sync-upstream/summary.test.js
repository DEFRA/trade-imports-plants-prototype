import { describe, expect, test } from 'vitest'

import {
  allChecksPassed,
  arrivedServices,
  buildSummary,
  MERGE_METHOD_LINE,
  NEEDS_PERSON_LABEL,
  pullRequestDecision,
  serviceArrivedLine,
  staleBaseSummary
} from './summary.js'

describe('buildSummary', () => {
  test('reports a clean no-op when upstream is already merged', () => {
    const text = buildSummary({
      branch: 'main',
      mergedCommits: [],
      appliedRules: [],
      conflictedPaths: [],
      checks: [],
      merged: true
    })

    expect(text).toContain('already merged')
    expect(text).not.toContain('## Checks')
    expect(text).not.toContain(MERGE_METHOD_LINE)
  })

  test('Should tell the reviewer to merge a sync with a merge commit, never a squash', () => {
    const text = buildSummary({
      branch: 'sync/upstream-2026-12-07',
      mergedCommits: [],
      appliedRules: [],
      conflictedPaths: [],
      checks: [],
      merged: false
    })

    expect(text).toContain(
      '**Merge this pull request with "Create a merge commit", never "Squash and merge".**'
    )
  })

  test('lists merged commits, applied rules, conflicts and checks', () => {
    const text = buildSummary({
      branch: 'sync/upstream-2026-09-24',
      mergedCommits: [{ hash: 'abc123', subject: 'feat: something upstream' }],
      appliedRules: [
        { path: 'scripts/lighthouse/run-audit.js', rule: 'deleted' },
        { path: 'src/prototype-defaults.js', rule: 'ours' },
        { path: 'src/server/app/engine/journey.js', rule: 'patched' }
      ],
      conflictedPaths: ['src/server/router.js'],
      checks: [
        { name: 'npm ci', passed: true },
        { name: 'lint', passed: false, detail: '1 problem' }
      ],
      merged: false
    })

    expect(text).toContain('sync/upstream-2026-09-24')
    expect(text).toContain('Merged 1 upstream commit(s).')
    expect(text).toContain('`abc123` feat: something upstream')
    expect(text).toContain('`scripts/lighthouse/run-audit.js` -> deleted')
    expect(text).toContain('`src/prototype-defaults.js` -> ours')
    expect(text).toContain('`src/server/app/engine/journey.js` -> patched')
    expect(text).toContain('src/server/router.js')
    expect(text).toContain('npm ci')
    expect(text).toContain('1 problem')
  })

  test('tells the maintainer, once per service, to retire a prototype service the real one replaced', () => {
    const text = buildSummary({
      branch: 'sync/upstream-2026-09-24',
      mergedCommits: [],
      appliedRules: [
        {
          path: 'src/server/app/services/transporters/index.js',
          rule: 'service-arrived',
          service: 'transporters'
        },
        {
          path: 'src/server/app/services/transporters/client.js',
          rule: 'service-arrived',
          service: 'transporters'
        }
      ],
      conflictedPaths: [],
      checks: [],
      merged: false
    })

    expect(arrivedServices([{ rule: 'ours' }])).toEqual([])
    expect(text).toContain('## Real services that arrived')
    expect(
      text.split('\n').filter((line) => line.startsWith('- `transporters`:'))
    ).toEqual([`- ${serviceArrivedLine('transporters')}`])
  })

  test('says so when nothing conflicted', () => {
    const text = buildSummary({
      branch: 'sync/upstream-2026-09-24',
      mergedCommits: [],
      appliedRules: [],
      conflictedPaths: [],
      checks: [],
      merged: false
    })

    expect(text).toContain('none - the merge resolved cleanly')
  })
})

describe('allChecksPassed', () => {
  test('is true only when every check passed', () => {
    expect(allChecksPassed([{ passed: true }, { passed: true }])).toBe(true)
    expect(allChecksPassed([{ passed: true }, { passed: false }])).toBe(false)
    expect(allChecksPassed([])).toBe(true)
  })
})

describe('pullRequestDecision', () => {
  test('is not draft and carries no label when everything is clean', () => {
    expect(
      pullRequestDecision({
        conflictedPaths: [],
        checks: [{ passed: true }, { passed: true }]
      })
    ).toEqual({ draft: false, label: undefined })
  })

  test('is draft and needs the label when there are conflicts', () => {
    expect(
      pullRequestDecision({
        conflictedPaths: ['src/server/router.js'],
        checks: [{ passed: true }]
      })
    ).toEqual({ draft: true, label: NEEDS_PERSON_LABEL })
  })

  test('is draft and needs the label when a real service arrived over a prototype-owned one', () => {
    expect(
      pullRequestDecision({
        conflictedPaths: [],
        checks: [{ passed: true }],
        arrivedServices: ['transporters']
      })
    ).toEqual({ draft: true, label: NEEDS_PERSON_LABEL })
  })

  test('is draft and needs the label when a check failed', () => {
    expect(
      pullRequestDecision({
        conflictedPaths: [],
        checks: [{ passed: true }, { passed: false }]
      })
    ).toEqual({ draft: true, label: NEEDS_PERSON_LABEL })
  })
})

describe('staleBaseSummary', () => {
  const found = {
    base: '2466185fb95e71abb496cc7cc69bffc79d929027',
    commit: {
      hash: '713e2dd6141772781736c00c02874d21effd2892',
      subject: 'fix: search the address picker by country'
    }
  }

  test('Should name the commit main holds and the merge base git still has', () => {
    const text = staleBaseSummary(found)

    expect(text).toContain('# Upstream sync refused')
    expect(text).toContain(
      'main already holds upstream `713e2dd` (fix: search the address picker by country)'
    )
    expect(text).toContain('merge base with upstream/main is still `2466185`')
  })

  test('Should give the command that records the commit as merged, by its full hash', () => {
    expect(staleBaseSummary(found)).toContain(
      'git merge -s ours 713e2dd6141772781736c00c02874d21effd2892 -m "chore: record upstream 713e2dd as merged"'
    )
  })
})
