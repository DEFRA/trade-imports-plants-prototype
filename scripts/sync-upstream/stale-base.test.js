import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import process from 'node:process'

import { afterEach, beforeEach, describe, expect, test } from 'vitest'

import { setRepoRoot } from './git.js'
import { findSquashedSync } from './stale-base.js'

const OVERRIDES = {
  deleted: ['sonar-project.properties'],
  ours: ['overrides.json', 'PROTOTYPE.md'],
  patched: [{ path: 'package.json', why: 'prototype name' }]
}

const PAGE_COUNT = 20
const FIRST_PAGE = 'src/pages/page-0.js'

const everyPage = (value) =>
  Object.fromEntries(
    Array.from({ length: PAGE_COUNT }, (_, index) => [
      `src/pages/page-${index}.js`,
      `export const page = ${value}\n`
    ])
  )

const gitEnv = () =>
  Object.fromEntries(
    Object.entries(process.env).filter(([name]) => !name.startsWith('GIT_'))
  )

const makeRepo = () => {
  const root = mkdtempSync(path.join(tmpdir(), 'sync-stale-base-'))
  const git = (...args) =>
    execFileSync('git', args, {
      cwd: root,
      env: gitEnv(),
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore']
    }).trim()
  const write = (files) => {
    for (const [file, content] of Object.entries(files)) {
      mkdirSync(path.dirname(path.join(root, file)), { recursive: true })
      writeFileSync(path.join(root, file), content)
    }
  }
  const commit = (message, files) => {
    write(files)
    git('add', '-A')
    git('commit', '--quiet', '--no-verify', '-m', message)
    return git('rev-parse', 'HEAD')
  }
  git('init', '--quiet', '--initial-branch=main')
  git('config', 'user.name', 'Fixture')
  git('config', 'user.email', 'fixture@example.com')
  git('config', 'commit.gpgsign', 'false')
  const base = commit('shared history', {
    'overrides.json': `${JSON.stringify(OVERRIDES)}\n`,
    'package.json': '{ "name": "frontend" }\n',
    'src/engine.js': 'export const engine = 0\n',
    ...everyPage(0)
  })
  return {
    root,
    git,
    commit,
    base,
    cleanup: () => rmSync(root, { recursive: true, force: true })
  }
}

describe('findSquashedSync', () => {
  let repo
  let upstream

  beforeEach(() => {
    repo = makeRepo()
    repo.git('switch', '--quiet', '-c', 'upstream-work')
    upstream = {
      pages: repo.commit('upstream changes every page', {
        ...everyPage(1),
        'package.json': '{ "name": "frontend", "version": "1" }\n'
      }),
      engine: repo.commit('upstream changes the engine', {
        'src/engine.js': 'export const engine = 1\n'
      }),
      later: repo.commit('upstream changes the first page again', {
        [FIRST_PAGE]: 'export const page = 2\n'
      })
    }
    repo.git('update-ref', 'refs/remotes/upstream/main', 'HEAD')
    repo.git('switch', '--quiet', 'main')
    repo.commit('prototype adds its own guide', {
      'PROTOTYPE.md': '# Prototype\n'
    })
    setRepoRoot(repo.root)
  })

  afterEach(() => repo.cleanup())

  test('Should name the newest upstream commit a squash merged sync brought in', () => {
    repo.commit('sync upstream, squash merged', {
      ...everyPage(1),
      'src/engine.js': 'export const engine = 1\n',
      'package.json': '{ "name": "prototype", "version": "1" }\n'
    })

    expect(findSquashedSync(OVERRIDES)).toEqual({
      base: repo.base,
      commit: { hash: upstream.engine, subject: 'upstream changes the engine' },
      differing: []
    })
  })

  test('Should still name it, with the one path main changed itself, when main holds 95% of its paths', () => {
    repo.commit('sync upstream, squash merged, with a prototype change', {
      ...everyPage(1),
      [FIRST_PAGE]: "export const page = 'prototype'\n",
      'src/engine.js': 'export const engine = 1\n'
    })

    expect(findSquashedSync(OVERRIDES)).toEqual({
      base: repo.base,
      commit: { hash: upstream.engine, subject: 'upstream changes the engine' },
      differing: [FIRST_PAGE]
    })
  })

  test('Should find nothing once a sync is merged with a merge commit', () => {
    repo.git('merge', '--quiet', '--no-ff', '--no-edit', upstream.engine)

    expect(findSquashedSync(OVERRIDES)).toBeUndefined()
  })

  test('Should find nothing when main holds none of the upstream changes', () => {
    expect(findSquashedSync(OVERRIDES)).toBeUndefined()
  })

  test('Should find nothing when main holds under 95% of the paths an upstream commit changed', () => {
    repo.commit('prototype takes the engine change alone', {
      'src/engine.js': 'export const engine = 1\n'
    })

    expect(findSquashedSync(OVERRIDES)).toBeUndefined()
  })
})
