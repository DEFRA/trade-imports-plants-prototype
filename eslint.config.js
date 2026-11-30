<<<<<<< HEAD
import { existsSync, readdirSync } from 'node:fs'
=======
import { readdirSync } from 'node:fs'
>>>>>>> upstream/main
import path from 'node:path'
import { includeIgnoreFile } from 'eslint/config'
import { neostandard } from 'neostandard'
import sonarjs from 'eslint-plugin-sonarjs'
import { codeQuality } from './eslint-rules/code-quality.js'
<<<<<<< HEAD
import { designerRules } from './scripts/designer/eslint-rules/index.js'
=======
>>>>>>> upstream/main

const SETS_DIR = path.join(import.meta.dirname, 'src/server/app/sets')
const SET_NAMES = readdirSync(SETS_DIR, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
<<<<<<< HEAD
  .filter(
    (entry) => !existsSync(path.join(SETS_DIR, entry.name, 'release.json'))
  )
=======
>>>>>>> upstream/main
  .map((entry) => entry.name)
const PLATFORM_LAYER = [
  'analysis',
  'bridge',
  'engine',
  'flow',
  'lib',
  'model',
  'services',
  'shared'
].map((dir) => `src/server/app/${dir}/**/*.js`)

export default [
  includeIgnoreFile(path.join(import.meta.dirname, '.gitignore')),
  ...neostandard({
    env: ['node', 'vitest'],
    noJsx: true,
    noStyle: true
  }),
  {
    files: ['**/*.fit.spec.js'],
    languageOptions: {
      globals: {
        DataTransfer: 'readonly',
        Option: 'readonly',
        getComputedStyle: 'readonly'
      }
    }
  },
  {
    files: ['src/server/**/*.js'],
    plugins: { sonarjs },
    rules: {
      curly: ['error', 'all'],
      'default-param-last': 'error',
      'max-params': ['error', 7],
      'no-shadow': 'error',
      'prefer-object-has-own': 'error',
      'sonarjs/cognitive-complexity': 'error',
      'sonarjs/concise-regex': 'error',
      'sonarjs/cyclomatic-complexity': 'error',
      'sonarjs/elseif-without-else': 'error',
      'sonarjs/function-return-type': 'error',
      'sonarjs/max-lines-per-function': 'error',
      'sonarjs/no-duplicate-string': 'error',
      'sonarjs/no-identical-functions': 'error',
      'sonarjs/no-nested-template-literals': 'error',
      'sonarjs/no-undefined-assignment': 'error',
      'sonarjs/no-unused-function-argument': 'error',
      'sonarjs/prefer-regexp-exec': 'error',
      'sonarjs/prefer-specific-assertions': 'error',
      'sonarjs/single-character-alternation': 'error',
      'sonarjs/super-linear-regex': 'error',
      'sonarjs/too-many-break-or-continue-in-loop': 'error'
    }
  },
  {
    files: ['src/**/*.test.js', 'src/**/*.fit.spec.js'],
    plugins: { sonarjs },
    rules: {
      'sonarjs/no-empty-test-file': 'error'
    }
  },
  {
    files: ['**/*.{js,cjs,mjs}'],
    plugins: { 'code-quality': codeQuality },
    rules: {
<<<<<<< HEAD
      'code-quality/no-tracking-references': [
        'error',
        { allow: ['design releases?', 'real service'] }
      ],
=======
      'code-quality/no-tracking-references': 'error',
>>>>>>> upstream/main
      'code-quality/no-silent-catch': 'error',
      'code-quality/no-message-only-error-log': 'error'
    }
  },
  {
    files: PLATFORM_LAYER,
    ignores: ['**/*.test.js', '**/test-support.js', '**/fixtures/**'],
    rules: {
      'code-quality/no-set-vocabulary': ['error', { terms: SET_NAMES }]
    }
  },
  {
    files: ['src/server/**/*.js'],
    ignores: ['**/*.test.js', '**/*.spec.js', '**/*.cy.js'],
    rules: {
      'no-magic-numbers': [
        'error',
        {
          ignore: [-1, 0, 1],
          ignoreDefaultValues: true,
          ignoreArrayIndexes: true
        }
      ]
    }
  },
  {
    // House conventions no shared plugin checks. See
    // scripts/designer/eslint-rules/ for why each one exists. Scoped to
    // src/server/app/sets/: routes elsewhere (the chooser, examples) are the
    // real service's own and out of a designer's reach.
    files: ['src/server/app/sets/**/*.js'],
    ignores: ['**/*.test.js', '**/*.spec.js', '**/*.cy.js'],
    plugins: { 'designer-rules': designerRules },
    rules: {
      'designer-rules/route-params-validated': 'error'
    }
  },
  {
    // Only design releases and the platform sample: high-risk-plants is the
    // real journey, proven by its own suite already. Only pages that
    // collect fields (add, edit): a delete or cancel confirmation posts
    // nothing to validate.
    files: [
      'src/server/app/sets/**/add/*.js',
      'src/server/app/sets/**/edit/*.js',
      'src/server/app/sets/**/features/*/controller.js'
    ],
    ignores: [
      'src/server/app/sets/high-risk-plants/**',
      '**/*.test.js',
      '**/*.spec.js'
    ],
    plugins: { 'designer-rules': designerRules },
    rules: {
      'designer-rules/post-handler-validates': 'error'
    }
  },
  {
    // The files a hand-off's patch proposes for plants-frontend: they must
    // not import the prototype's own plumbing.
    files: [
      'src/server/app/services/*/index.js',
      'src/server/app/services/*/client.js'
    ],
    plugins: { 'designer-rules': designerRules },
    rules: {
      'designer-rules/service-barrel-imports': 'error'
    }
  },
  {
    files: ['src/server/app/sets/*/assets/**/*.js'],
    languageOptions: {
      globals: neostandard({
        env: ['browser'],
        noJsx: true,
        noStyle: true
      }).find(({ name }) => name === 'neostandard/globals').languageOptions
        .globals
    },
    rules: {
      'no-magic-numbers': 'off'
    }
  }
]
