# Testing the platform

Run commands from the repository root.

## Unit and contract tests

`npm test` builds the frontend and runs the complete Vitest suite with coverage.
`npm run test:high-risk-plants` runs only the set's own tests, without coverage.
Platform tests live beside the L1 and L2 modules they exercise; set tests live
under `src/server/app/sets/high-risk-plants/`.

Important composition and convention checks include:

- [`src/server/app/routes.test.js`](../routes.test.js)
- [`src/server/app/contract.test.js`](../contract.test.js)
- [`src/server/app/copy-convention.test.js`](../copy-convention.test.js)
- [`src/server/app/copy-parity.test.js`](../copy-parity.test.js)
- [`src/server/app/indexed.test.js`](../indexed.test.js)
- [`src/server/app/store-ops.test.js`](../store-ops.test.js)
- [`src/server/app/obligation-purity.test.js`](../obligation-purity.test.js)
- [`src/server/app/one-load-per-request.test.js`](../one-load-per-request.test.js)

The contract test is the table that pins each collecting controller to
committing exactly the obligations its `meta.collects` declares. That table is
manual: a controller absent from it does not make the test fail, so every new
collecting page adds its own case even when the suite is green. The recipes
under [the set docs](../sets/high-risk-plants/docs/README.md#recipes) each name
the case they need.

Tests may compose a real set with platform code. Production imports remain subject
to the layer rules.

The unit fixture installs under the shipped set's id, so the URLs unit tests see
are the URLs production serves. `installFixture()` is idempotent: the global
set-up calls it, and a test that reconfigures a port calls it again to put the
fixture back.

## Proving a date does not depend on the time zone

The unit suite runs under `TZ=UTC` (the `test`, `test:high-risk-plants` and
`test:watch` scripts in `package.json`), so every test starts from the same
zone wherever it runs. UTC is also the one zone where a renderer that reads
the process zone and one that does not give the same answer, so a date test
that never moves the zone cannot fail when that fault is live.

[`run-in-zone.js`](../../common/test-helpers/run-in-zone.js) moves the process
zone for one block of assertions:

- `runInZone(zone, assertions)` sets `TZ`, checks the move took (Node caches
  the zone, and a runtime that stopped honouring the change would leave every
  zone test passing for nothing), runs the assertions and puts `TZ` back. An
  unset `TZ` is deleted rather than assigned back: `process.env` turns
  `undefined` into the string `'undefined'`, an invalid zone every later test
  in the worker would inherit. That only shows when a file runs on its own,
  outside the `TZ=UTC` scripts.
- `WEST_OF_UTC` (`America/New_York`) catches a renderer that reads the process
  zone: midnight UTC on the 21st is the 20th in New York.
- `EAST_OF_UTC` (`Pacific/Auckland`) catches parsing or building that reads
  local time: a date-only `2026-07-21` read as Auckland midnight is the 20th in
  UTC, an offset-less `2026-09-10T23:35:39` read as Auckland time is the 10th
  in London, and a date built from local parts lands a day early.

Run a rendering test under both. Do not swap them for `UTC` or
`Europe/London`: `UTC` arms neither fault, London is on UTC all winter, and as
the process zone London equals the service zone, so it can never show a
renderer reading the process zone in place of `SERVICE_TIME_ZONE`.

[`with-service-zone-west-of-utc.js`](../../common/test-helpers/with-service-zone-west-of-utc.js)
swaps `SERVICE_TIME_ZONE` itself for `WEST_OF_UTC` and hands back a fresh
import of the module under test. Under the real `Europe/London`, which is
never behind UTC, a renderer that converts a calendar date through the service
zone and one that does not agree on every date, so only a west service zone
shows which one a function or a dashboard column uses. It replaces one of the
project's own modules, which the house rules otherwise forbid: that module
holds one constant and no behaviour, and exists so it can be swapped. Assert
beside each use that a moment moves back a day, so the swap is shown to be
live. The swap resets the module registry, so a test whose module reads the
set context registers the set's mount in the fresh registry before importing
it (see the dashboard row test).

## The second set and the completeness gate

[`test/fixtures/second-set.js`](../../../../test/fixtures/second-set.js) is a
second obligation set that exists only for tests. Co-residency is a property of
the platform, not of one set, so proving it needs two sets mounted in one
process. The fixture is the smallest set that fills every `configure*` seam and
mounts under its own prefix. Its routes echo the configuration they resolve, so
a test can read back which set answered and with whose obligations.

[`set-completeness.test.js`](../set-completeness.test.js) proves a set that
forgets a seam does not mount. Three seams answer benignly when unconfigured:
the journey flow returns no sections and no task rows, the session returns the
shared default cookie names, and the readiness roll-up answers false forever.
The completeness gate turns each of those into a failed mount. The probe
gateways are built in that test, not in the second set, because each probe has
to be wrong in one specific way and the second set is correctly wired.

## Architecture and formatting

`npm run lint` runs JavaScript, stylesheet and architecture linting. Dependency
Cruiser scans `src/server/app` and enforces the L1–L4 rules in
[`.dependency-cruiser.cjs`](../../../../.dependency-cruiser.cjs).

`npm run format` writes Prettier formatting. `npm run format:check` verifies it.

## Browser-test projects

Playwright has two projects in
[`playwright.config.js`](../../../../playwright.config.js). Both are frontend
integration tests ("fit") — the real frontend server and browser, but every
external integration (backend, auth) is stubbed, so no real deployed service
is involved:

- `journeys` runs repository-level journeys from `fit/`
- `features` runs co-located journey feature specs from
  `src/server/app/sets/high-risk-plants/journeys/linear/features/`

Both projects match nothing today. `fit/` holds only its `sign-in.js` helper and
the set owns no features, so `npm run test:fit` passes vacuously. Treat a green
Playwright run as no evidence until the first spec lands.

The platform index does not define set-specific test cases. See the
[high-risk-plants testing guide](../sets/high-risk-plants/docs/testing.md) for
fixtures, feature specs and accessibility expectations.

## Cross-repository coverage

Contracts that cross frontend and backend repositories are described in
[Cross-repository test ownership](test-ownership.md).
