# trade-imports-plants-prototype

New here? [PROTOTYPE.md](PROTOTYPE.md) is written for designers — running it, what a set is, adding one, and how syncing with the real service works.

The frontend for the high-risk plants import notification journey. It runs on
the same obligation and journey platform as the live-animals frontend: a
journey-agnostic engine under `src/server/app/`, with all journey content in
the `high-risk-plants` set beneath it. The set provides the notification
journey from commodity selection through declaration and confirmation.

- [Platform documentation](src/server/app/docs/README.md)
- [High-risk-plants set and journey documentation](src/server/app/sets/high-risk-plants/docs/README.md)
- [Accessible autocomplete guide](src/server/common/components/accessible-autocomplete/README.md)

Run the set's unit suite from the repo root: `npm run test:high-risk-plants`.

## For maintainers

The prototype maintainer reviews and merges designers' pull requests and the
weekly sync pull requests.

- **Runtime.** The prototype runs on its own stubs everywhere, sign-in
  included: locally with `npm run dev`, and in CDP dev from the production
  image its own `Dockerfile` builds. `STUB_MODE`'s bypass is honoured in
  production too, by design (Sam's decision) — the deployed prototype
  signs in exactly the way a local `npm run dev` does, so it needs no
  Defra ID stub and no `DEFRA_ID_*` variables in CDP dev. Setting
  `STUB_MODE=false` restores plants-frontend's own Defra ID sign-in. The
  pull-request boot check in `.github/workflows/check-pull-request.yml`
  proves the deployed shape every time: it boots the built image in
  production mode and drives a stub sign-in through to the chooser, then
  boots it again with a password set and signs in through the password page.
- **The prototype password.** CDP puts nothing in front of a service, so
  the prototype has its own shared password, the way the GOV.UK Prototype
  Kit protects a deployed prototype. Add a CDP secret called
  `PROTOTYPE_PASSWORD` to the prototype's dev environment in the CDP portal
  and redeploy: every page but `/health` then asks for it first (the
  password page is at `/prototype-password`), and remembers it in a signed
  cookie for 30 days. Unset, the prototype is open to anyone who reaches it,
  and says so in its start-up log. Changing the secret signs everyone out.
  `/prototype-password/sign-out` forgets it in one browser. It is one shared
  password for now; the code lives in `src/server/prototype-password/`.
  Try it locally with `PROTOTYPE_PASSWORD=<anything> npm run dev`.
- **Env vars.** `src/config/config.js` is the one list, with each
  variable's `doc` saying what it is for and what it defaults to. The
  redirect URLs already default to this prototype's own port (3103), not
  plants-frontend's 3003. The header's "Address book" link is deliberately
  dead — no env var sets it — because the address book belongs to the
  Import Notification Service, which this prototype does not include.
- **One instance.** Run a single instance in CDP dev. Data lives in
  memory (`SESSION_CACHE_ENGINE=memory`, the stub stores), so a second
  instance would show a different set of examples to different visitors
  depending on which one served them.
- **Data resets.** Every merge to `main` redeploys the prototype, which
  restarts the process and empties every set back to its seeded examples
  — the same thing "Reset this prototype's data" does for one set on
  request. Nothing else clears it.
- **Freeze merges during research.** A merge mid-session would reset
  every participant's data. Ask the team not to merge anything from
  "before a demo or a research session" (PROTOTYPE.md, "Deploying and
  merging") until the session ends.
- **The demo page and the technical report.** Every pull request, and every
  push to `main`, builds a stakeholder demo page — the most important
  journeys first, each with a video, paced so it is watchable — plus the
  full Playwright report (FIT tests plus every walkthrough, with traces) at
  `tests/` underneath it. Both publish to the `gh-pages` branch together:
  `reports/pr-<n>/` for a pull request, the site root
  (`https://defra.github.io/trade-imports-plants-prototype/`) for `main`, so
  the lasting link never depends on a pull request having existed
  (`reports/main/` stays as a redirect to the root, for links made before
  the move). The pull request gets a comment leading with the demo page
  link. A nightly job (`.github/workflows/prune-reports.yml`) removes closed
  pull requests' reports, so `gh-pages` stays small; the root demo page and
  report are never pruned. Each run is also uploaded as the
  `prototype-playwright-report` Actions artifact (the demo page plus
  `tests/`), so a run's report can still be read if publishing fails.

Two things are still pending:

- `.claude/settings.json` is still plants-frontend's copy, so it wires up
  three Sonar hook scripts `overrides.json` deletes rather than the
  designer edit guard (`scripts/designer/hooks/guard-edit.js`). Replacing
  it, and adding it to `overrides.json` `ours` in the same commit on a
  `chore/<slug>` branch, so the weekly sync stops restoring the Sonar
  hooks, is Sam's call: raise it with him before making the change.
- Once the prototype is deployed, put its address in `deployedUrl` in
  [`scripts/designer/prototype.json`](scripts/designer/prototype.json) (the
  research sheet reads it from there) and in PROTOTYPE.md, "Deploying and
  merging".

## Current state

The high-risk-plants journey is implemented, with a notification dashboard,
a task-list hub, collecting pages and a review and submission flow. The entry
guard sends an unstarted notification to the commodity-type question. See
[The served surface today](src/server/app/sets/high-risk-plants/docs/README.md#the-served-surface-today)
for the registered routes and tasks, and
[Recipe exemplars](src/server/app/sets/high-risk-plants/docs/README.md#recipe-exemplars)
for real features to follow when extending the journey.

Deployed end-to-end tests for this service live in the shared tests repository
`trade-imports-ins-tests`, as its `plants` domain (`tests/plants/`) alongside
`animals`, `animals-admin` and `ins`. See
[Cross-repo test ownership](src/server/app/docs/test-ownership.md).

- [Requirements](#requirements)
- [Server-side caching](#server-side-caching)
- [Redis](#redis)
- [Call counts](#call-counts)
- [Proxy](#proxy)
- [Local development](#local-development)
- [Auth](#authentication-trade-imports-defra-id-stub)
- [Docker](#docker)
- [Licence](#licence)

## Requirements

### Node.js

Node 26.13.1 or later, and npm 11.6.2 or later — the floor in `engines`.
`.nvmrc` pins Node 26.13.1.

To use the correct version of Node.js for this application, via nvm:

```bash
cd trade-imports-plants-prototype
nvm use
```

## Server-side caching

We use Catbox for server-side caching. By default the service uses CatboxRedis
when deployed and CatboxMemory for local development. Override with
`SESSION_CACHE_ENGINE`, set to either `redis` or `memory`.

CatboxMemory (`memory`) is _not_ suitable for production use: the cache is not
shared between instances of the service and does not survive a restart.

## Redis

Redis is an in-memory key-value store. Every instance of a service has access to
the same Redis key-value store, similar to how services might have a database.
All frontend services are given a namespaced prefix that matches the service
name, so `my-service` has access to everything in Redis prefixed with
`my-service`.

The client pins the RESP2 protocol. ioredis 6 defaults to RESP3, and RESP2
keeps the session store's AUTH and SELECT handshake unchanged.

## Call counts

For every page request it handles, the service counts the calls that request
made to its journey backend, the times it read the signed-in session record
<<<<<<< HEAD
from the session store, and the calls it made to systems outside the INS
boundary. A page request is every request except `GET /health`,
`GET /favicon.ico`, the static asset route and `/call-counts` itself: form
posts, redirects, rendered pages and the 404 page all count. A backend call is one `fetch` to the journey backend, made
through `backendFetch`. A session resolution is one read of the session record
by the auth plugin or by the view context; the session state yar loads is not
counted.
=======
from the session store, and every call it made to an HTTP dependency, by
dependency and operation (the journey backend included). Commands sent to the
session store are not counted there. A page request is every request except
`GET /health`, `GET /favicon.ico`, the static asset route and `/call-counts`
itself: form posts, redirects, rendered pages and the 404 page all count. A
backend call is one call to the journey backend through `backendFetch`,
counted once even when a refused or slow connection is retried. A session
resolution is one read of the session record by the auth plugin or by the view
context; the session state yar loads is not counted.

A request's counts live in an `AsyncLocalStorage` store. hapi gives no public
hook that runs the whole request inside one async context, so the call-counts
plugin wraps each request's private `_lifecycle` and `_postCycle` methods to run
inside the store, the same way `@defra/hapi-tracing` keeps its trace id. A
view renders outside that async context, so a session resolution is counted
against the request it is read for rather than through the store.
>>>>>>> upstream/main

Running totals are kept per route and served at `GET /call-counts`. `DELETE
/call-counts` clears them.

```json
{
  "service": "trade-imports-plants-frontend",
  "since": "2026-10-07T12:00:00.000Z",
  "totals": {
    "pageRequests": 2,
    "backendCalls": 3,
    "sessionResolutions": 4,
<<<<<<< HEAD
    "externalCalls": {}
=======
    "externalCalls": {
      "plants-backend": { "get-fulfilment": 2, "replace-notification": 1 },
      "address-book": { "list-addresses": 1 }
    }
>>>>>>> upstream/main
  },
  "routes": [
    {
      "method": "get",
      "path": "/high-risk-plants/notifications/{id}/origin",
      "pageRequests": 2,
      "backendCalls": 3,
      "sessionResolutions": 4,
<<<<<<< HEAD
      "externalCalls": {}
=======
      "externalCalls": {
        "plants-backend": { "get-fulfilment": 2, "replace-notification": 1 },
        "address-book": { "list-addresses": 1 }
      }
>>>>>>> upstream/main
    }
  ]
}
```

| Variable                       | Default                        | Effect                                                                                                                             |
| ------------------------------ | ------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------- |
| `CALL_COUNTS_ENDPOINT_ENABLED` | `true` locally, `false` on CDP | Serves `GET` and `DELETE /call-counts`, which need no sign-in                                                                      |
| `CALL_COUNTS_METRICS_ENABLED`  | `false` locally, `true` on CDP | Writes one EMF document per page request: `page.request.backend.calls` and `page.request.session.resolutions`, `request.kind=page` |

The performance-test suite reads these counts and reports the ratios; see Call
ratios in the trade-imports-performance-tests README.

## Proxy

We use forward-proxy, which is set up by default. To make use of it,
`import { fetch } from 'undici'`: because of the
`setGlobalDispatcher(new ProxyAgent(proxyUrl))` call, requests use the
ProxyAgent dispatcher.

If you are not using Wreck, Axios, Undici or a similar HTTP client that uses
`Request`, provide the proxy dispatcher yourself:

```javascript
import { ProxyAgent } from 'undici'

return await fetch(url, {
  dispatcher: new ProxyAgent({
    uri: proxyUrl,
    keepAliveTimeout: 10,
    keepAliveMaxTimeout: 10
  })
})
```

## Local development

### Setup

Install application dependencies:

```bash
npm install
```

### Git hooks

`npm install` installs the pre-commit hook — `postinstall` runs
`npm run setup:husky`. The hook runs `npm run git:pre-commit-hook`: format
check, lint and the unit suite.

### Development

To run the application in `development` mode:

```bash
npm run dev
```

It serves on port 3103.

### Production

To mimic the application running in `production` mode locally:

```bash
npm start
```

### Npm scripts

All available npm scripts are in [package.json](./package.json). To list them:

```bash
npm run
```

The ones you will use most:

```bash
npm run test:high-risk-plants   # the set's own Vitest suite, no coverage
npm test                        # the full Vitest suite with coverage
PORT=3053 npm run test:fit:features
npm run test:fit:journeys
npm run lint                    # JS, template comments, stylesheet and dependency-cruiser
npm run format
```

`npm run fit:start` — the one the Playwright web server uses — stays
stub-backed and needs no stack.

`npm run lint:arch` runs Dependency Cruiser over `src/server/app` and enforces
the L1–L4 layer rules in `.dependency-cruiser.cjs`. Production code cannot use
test exemptions.

`eslint.config.js` ignores everything `.gitignore` lists, because neostandard
scopes its own `ignores` to its own layers. It gives Playwright specs the
browser globals their `page.evaluate` callbacks use, runs the SonarCloud
quality-gate rules that have ESLint equivalents on `src/server`, and runs the
house rules in `eslint-rules/code-quality.js`. `npm run lint:templates` checks
Nunjucks comments for the same tracking references.

## AUTHENTICATION (trade-imports-defra-id-stub)

This prototype is never part of the workspace docker stack (see "Local
stack" below): it runs against the Defra ID stub standalone, or with
`STUB_MODE=true` bypassing the OIDC round trip entirely (see below).

To run against a real stub on `localhost:3007`, create an env file:

```
DEFRA_ID_OIDC_CONFIGURATION_URL=http://localhost:3007/idphub/b2c/b2c_1a_cui_cpdev_signupsigninsfi/.well-known/openid-configuration
DEFRA_ID_CLIENT_ID=8c5e0bd-8223-4908-a5aa-c9c1d7cddaac
DEFRA_ID_CLIENT_SECRET=test_value
DEFRA_ID_SERVICE_ID=aeaa0a80-15f3-48b2-8bd7-0e02874b3d32
DEFRA_ID_POLICY=b2c_1a_cui_cpdev_signupsigninsfi
```

Alternatively set `STUB_MODE=true`, which serves stub data and signs its own
session instead of doing the Defra ID OIDC exchange. Auth is still enforced —
only the external round-trip is bypassed. Unlike plants-frontend, this
prototype honours the switch in production too, by design (Sam's decision):
`prototype-defaults.js` turns it on unless it is already set, so the deployed
prototype signs in exactly the way `npm run dev` does. Set `STUB_MODE=false`
to restore plants-frontend's own Defra ID sign-in. The Playwright suite sets
`STUB_MODE=true` for its own web server, so `npm run test:fit` needs no other
service running.

Stub sign-in lets anyone in, so the prototype adds its own shared password in
front of every page when `PROTOTYPE_PASSWORD` is set (a CDP secret on the
deployed prototype; see "For maintainers" above). It sits before sign-in, so a
visitor gives the password first and then signs in as usual.

### Cookie SameSite settings

| Cookie                       | SameSite         | Set by                                                            |
| ---------------------------- | ---------------- | ----------------------------------------------------------------- |
| Session cookie               | `Strict`         | fixed in the auth plugin                                          |
| Defra ID (Bell) state cookie | `Lax` by default | `DEFRA_ID_STATE_COOKIE_SAME_SITE` (`defraId.stateCookieSameSite`) |

The Defra ID callback is a cross-site, top-level navigation. A `Strict` state cookie is not sent on it, so sign-in fails.

### Cookie SameSite settings

| Cookie                       | SameSite         | Set by                                                            |
| ---------------------------- | ---------------- | ----------------------------------------------------------------- |
| Session cookie               | `Strict`         | fixed in the auth plugin                                          |
| Defra ID (Bell) state cookie | `Lax` by default | `DEFRA_ID_STATE_COOKIE_SAME_SITE` (`defraId.stateCookieSameSite`) |

The Defra ID callback is a cross-site, top-level navigation. A `Strict` state cookie is not sent on it, so sign-in fails.

## Docker

### Development image

> [!TIP]
> On Apple Silicon you may need to add `--platform linux/amd64` to the
> `docker build` command, for example
<<<<<<< HEAD
> `docker build --platform=linux/amd64 --no-cache --tag trade-imports-plants-prototype .`
=======
> `docker build --platform=linux/amd64 --no-cache --tag trade-imports-plants-frontend .`
>>>>>>> upstream/main

Build:

```bash
docker build --target development --no-cache --tag trade-imports-plants-prototype:development .
```

Run:

```bash
docker run -p 3103:3103 trade-imports-plants-prototype:development
```

### Production image

Build:

```bash
docker build --no-cache --tag trade-imports-plants-prototype .
```

Run:

```bash
docker run -p 3103:3103 trade-imports-plants-prototype
```

### Local stack

This repository carries no compose file of its own, and **the workspace
stack does not run this prototype**: `tim docker up` (or `tim docker dev`)
in [DEFRA/trade-imports-workspace](https://github.com/DEFRA/trade-imports-workspace)
stands up MongoDB, Floci, Redis, the stubs and the real trade-imports
services, but never this one. This prototype always runs on its own
stubs, with `npm run dev`, whether or not the stack is running.

<<<<<<< HEAD
The header's "Address book" link is deliberately dead, stack running or
not: the address book belongs to the Import Notification Service, which
this prototype does not include, and there is no setting that points the
link at a real one, local or deployed. It is never needed to see a change
made here.
=======
```bash
# from the workspace root
tim docker up                     # full stack from published images
tim docker dev                    # built from local source under repos/
tim docker up -e plants-frontend  # everything except this service (run it via npm run dev)
```

A cross-repo change must use the **same branch name** in every repository it
touches: the stack probes each repository for a branch-tagged image and falls
back to `:latest` per service, so a mismatched name silently picks up someone
else's image.

## Lighthouse

`npm run lighthouse` seeds its audit targets from the app's own registered
routes, then runs Lighthouse CI against them.

The set registers journey pages, which supply the derived audit URL list. The
[Lighthouse guide](src/server/app/sets/high-risk-plants/docs/lighthouse.md)
covers what each page increment adds, the score floors and the contribution
steps.

## SonarCloud

Instructions for setting up SonarCloud are in
[sonar-project.properties](./sonar-project.properties).
>>>>>>> upstream/main

## Licence

THIS INFORMATION IS LICENSED UNDER THE CONDITIONS OF THE OPEN GOVERNMENT LICENCE
found at:

<http://www.nationalarchives.gov.uk/doc/open-government-licence/version/3>

The following attribution statement MUST be cited in your products and
applications when using this information.

> Contains public sector information licensed under the Open Government license v3
