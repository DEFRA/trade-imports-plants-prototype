import { defineConfig, configDefaults } from 'vitest/config'

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    clearMocks: true,
    setupFiles: [
      './test/setup-obligation-set.js',
      './test/setup-organisation-context.js'
    ],
<<<<<<< HEAD
    // The service default is real mode; the unit suite opts into stub, the same
    // way the Playwright suite does. Tests that exercise real mode set the flag
    // themselves and restore it.
    env: { STUB_MODE: 'true', AWS_EMF_ENVIRONMENT: 'Local' },
    // Playwright FIT specs are run by Playwright, not vitest.
=======
    // STUB_MODE: run against the stubbed services, not the real ones.
    // AWS_EMF_ENVIRONMENT: write metric documents to stdout, with no agent.
    // LOG_FORMAT: write log lines as ECS JSON, the deployed format.
    env: { STUB_MODE: 'true', AWS_EMF_ENVIRONMENT: 'Local', LOG_FORMAT: 'ecs' },
>>>>>>> upstream/main
    exclude: [
      ...configDefaults.exclude,
      'fit/**',
      'src/server/app/sets/high-risk-plants/journeys/linear/features/**/*.fit.spec.js'
    ],
    coverage: {
      provider: 'v8',
      reportsDirectory: './coverage',
      reporter: ['text', 'lcov'],
      include: ['src/**/*.js'],
      exclude: [
        ...configDefaults.exclude,
        '**/*.test.js',
        '**/*.fit.spec.js',
        '.public',
        'coverage',
        'postcss.config.js',
        'stylelint.config.js',
        'vitest.config.js',
        '.sonarlint',
        'babel.config.cjs'
      ]
    }
  }
})
