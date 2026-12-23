# Architecture: layers and composition

The application separates reusable platform machinery from obligation-set data and
journey presentation. Dependency Cruiser enforces the boundaries in
[`.dependency-cruiser.cjs`](../../../../.dependency-cruiser.cjs).

## L1: composition and registry

The files directly under `src/server/app/` compose the application.
[`src/server/app/routes.js`](../routes.js) is only the export barrel; the per-set
gateways it re-exports — today
[`routes-high-risk-plants.js`](../routes-high-risk-plants.js) — are the only
production modules outside a set that import `sets/**`.
[`src/server/router.js`](../../router.js) mounts each gateway under its own
prefix and redirects `/` to the default set.

At boot, `routes-high-risk-plants.js` registers its mount and, inside its own
set context:

- gives the high-risk-plants manifest to
  [`configureObligationSet()`](../model/obligations/manifest.js)
- gives feature bindings to
  [`configureFulfilmentRegistry()`](../bridge/fulfilment-registry.js)
- gives journey sections, task rows, row status, flow-only keys, the entry guard
  target, the Import Notification Service type question address, layout and
  section captions to
  [`configureJourneyFlow()`](../flow/journey-flow.js), which forwards the
  journey's flow-only keys into
  [`bridge/flow-only-keys.js`](../bridge/flow-only-keys.js)
- injects the check-your-answers readiness roll-up from
  [`flow/section-status.js`](../flow/section-status.js) through
  [`configureReadyForCheckYourAnswers()`](../bridge/readiness-config.js)
- builds the obligation-to-page dispatch index with
  [`buildDispatch()`](../flow/dispatch.js)
- injects records and session adapters through
  [`configureRecords()`](../engine/persistence/records.js) and
  [`configureSession()`](../engine/persistence/session.js)
- registers the journey cookies (the known journeys and the flow-only answers, as
  [`session.js`](../engine/persistence/session.js) names them), the entry guard and
  the Hapi routes

The purity and binding-coverage assertions run after those registrations and before
routes are added to the server.

## L2: set-agnostic platform

The reusable code lives in these directories:

- `model/` — pure obligation evaluation, state queries and helper metadata
- `bridge/` — the translation between obligations and page-shaped fulfilments
- `engine/` — stateful reads, writes and abstract persistence ports
- `flow/` — dispatch, gates, prerequisites, navigation and injected journey policy
- `services/` — IO adapters and reference-data services
- `lib/` — small generic helpers, including validation
- `shared/` — common controller and template support
- `analysis/` — journey simulation and reachability tooling

`src/shared/` holds pure helpers that both the browser bundle (`src/client/`) and the server import, such as `escape-html.js`.

Production L2 code does not import a set. Set and journey data arrive through L1
configuration.

## L3: obligation sets

Each set owns its manifest and section declarations under
`sets/<set>/obligations/`. An obligation set may use L2 model helpers,
but it does not import a journey.

The high-risk-plants manifest is
[`src/server/app/sets/high-risk-plants/obligations/index.js`](../sets/high-risk-plants/obligations/index.js).
The generic manifest accessors remain in
[`src/server/app/model/obligations/manifest.js`](../model/obligations/manifest.js).

## L4: journeys

A journey owns page identity, controllers, templates, copy, bindings, its one page
order, task rows and entry guard. The session holds no record of how a notification
was started. The entry guard lets a notification that holds a committed user answer through
and sends any other notification on a guarded path to the journey's entry page.
On a guarded path, the guard itself answers a notification that cannot be found
with the service's standard page not found (404), on every page, the review
included, before any page runs, and sends nothing to the entry page or the
notification list. Of the exempt paths, cancel-amend and delete answer a
reference they cannot find with the same standard page not found; the amend
page and the copy post open the set's own notification list.
Journeys may use their own set and L2 APIs. They do not import another journey or
another set.

The high-risk-plants linear journey uses two Nunjucks roots configured in
[`src/config/nunjucks/nunjucks.js`](../../../config/nunjucks/nunjucks.js):

- `src/server/app` resolves shared views such as `shared/layout.njk`
- `src/server/app/sets` resolves journey views

Its configuration is
[`src/server/app/sets/high-risk-plants/journeys/linear/config.js`](../sets/high-risk-plants/journeys/linear/config.js):

```js
export const TEMPLATES = 'high-risk-plants/journeys/linear'
export const LAYOUT = 'shared/layout.njk'
```

## Enforced boundaries

Dependency Cruiser scans all of `src/server/app`. Its error-level rules prevent:

- L2 production imports from `sets/**`
- set imports outside `routes.js` and the per-set `routes-<set-id>.js` gateways
- obligations importing journeys
- one journey importing a sibling journey
- one set importing another set
- engine imports from services or higher runtime layers
- model, bridge and flow imports that cross their allowed boundaries
- circular dependencies

No violation is baselined. `.dependency-cruiser-known-violations.json` is empty,
so `npm run lint:arch` is green on the rules themselves. The bridge reaches
nothing in `flow`: the journey's flow-only keys are held in
[`bridge/flow-only-keys.js`](../bridge/flow-only-keys.js) and forwarded there by
`configureJourneyFlow`, and the check-your-answers readiness roll-up reaches
[`bridge/readiness-config.js`](../bridge/readiness-config.js) by injection from
the set's gateway, `routes-high-risk-plants.js`. Unconfigured, that seam is
fail-closed.

Tests may compose real layers, but production code cannot use test exemptions.

## Set context

A request finds its set from its path: the longest mount prefix wins, whatever
the registration order. `setContextExtension` enters that set on `onRequest`,
before routing, so the shared error page on an unrouted path and the view
marshal step, which runs after the handler returns, both resolve the right set.
`createServer()` in `src/server/server.js` registers it server-wide, not as a
set's own `onPreAuth`: a request that matches no route runs no route's
extensions, so a 404 under a set's mount would otherwise have no set.
`routeWithSetContext()` runs every method a set's route declares — `handler`,
`options.handler`, `options.pre` and `ext` entries — inside that set.

A seam made with `setKeyed(label, { configuredBy })` is required: a set that
mounts without calling `configuredBy` is rejected. A seam with a default
registers nothing.

`kit.base()` resolves the layout and caption through the active set, so a page
outside every set uses `kit.serverWideBase()`, and the error page uses
`kit.chromeFor()` to choose between them from the request path. The chrome's
home link is the set's own dashboard, or `/` for a page outside every set. The
global view context in
[`config/nunjucks/context/context.js`](../../../config/nunjucks/context/context.js)
gives every rendered view the same `homeUrl` and active navigation item, worked
out from the request path, and a view's own context wins.

## Feature folders

A feature's production controllers do not share controller logic with another
feature's controllers. The rule covers production controllers only, never test
support. Importing a sibling feature's helper — a page identity, a view-model
function or a test helper — is fine.

## Shared controller support: `shared/kit.js`

[`shared/kit.js`](../shared/kit.js) holds what every journey page does the same
way:

- page chrome: `base()`, `serverWideBase()`, `chromeFor()`, `journeyStrip()`,
  `SURFACES` and `surfaceClass()`
- errors: `errorSummary()`, `fieldError()` and `logRefusal()`
- where a POST goes next: `hubExitTarget()` and `nextTarget()`
- where a page's Back link goes: `trailBackLink()`, with `carryTrail()` and `pushTrail()` for the links that keep the trail
- the return marker a sub-page round trip carries: `withReturnMarker()` and `readReturnMarker()`
- saving: `recoverableSave()` and `pageRoutes()`
- date fields: `readDate()` and `dateField()`

[`shared/trail.js`](../shared/trail.js) owns the trail and return marker operations, and `kit.js` re-exports them.

A helper belongs in `kit.js` only when every journey page could use it and it
names no feature, set or page. Validation rules go in
[`lib/validate/`](../lib/validate/index.js), copy in the feature's `copy/`
folder, and backend calls in `services/`.

## How this repo does common things

### Concurrency token

Every journey page carries the journey's `concurrencyToken`: `kit.base()` puts
it on the view and the template posts it back in a hidden field. A save whose
token is stale throws `STALE_CONCURRENCY_TOKEN`. `kit.pageRoutes()` turns that
into a redirect to the same page with `?staleAction=1`, and logs it.

The amend confirmation page is an exception: it changes no answer, so its
form posts the crumb alone and relies on the status re-check in
`amendableJourney` to refuse an amend that is no longer possible.

### POST redirects

A POST that saves redirects (post, redirect, get): to `kit.nextTarget()` on
success, or to the page a refusal names. A POST that fails validation
re-renders the page with status 400 and does not redirect. The address-book
pickers (place of destination, consignor, consignment contact) render from a
POST on purpose: Search posts the form with `action=search` and the page
re-renders with the results, keeping the trader's choice. Moving page is the
other route, and it is a GET, not a submit, so it never saves and never
refuses: the page link carries the search term, the page, the address held
as chosen and the trail in its query string. Carrying the trail keeps Back
pointing at the place the trader came from after they move page, as
`flow-and-gates.md` describes; where a save goes is `kit.nextTarget()`'s
business, and paging does not change it. What the picker shows, and how many
a page, is in the high-risk plants set guide under "The served surface
today".

### Page title

A controller passes the page's own title to `kit.base()`.
[`shared/layout.njk`](../shared/layout.njk) builds the `<title>` from it: the
error prefix when the page shows an error summary, then the page title, the
service name and GOV.UK. A page never builds its own `<title>`.

A link destination that is the same in every language, such as the phase
banner's feedback address, is set in `shared/layout.njk`, not in copy.

### Backend HTTP clients

Each call to an HTTP dependency (journey backend, address book, reference data)
lives in its own module under `services/`, for example
[`services/ports/client.js`](../services/ports/client.js) and
[`services/persistence/records/real/http/`](../services/persistence/records/real/http/send.js).
A controller calls the service, never `fetch`. Call counting and metrics
helpers wrap a client; they do not hold one.

A client never calls `fetch` directly either. It goes through
[`backendFetch`](../../common/helpers/backend-client/backend-fetch.js) or
[`measureExternalResponse` and `measureExternalCall`](../../common/helpers/metrics/external-call-metrics.js),
under a fixed operation name, so every call records its metric, log line and
availability. Each operation is listed in
[`services/dependency-operations.test.js`](../services/dependency-operations.test.js),
which proves every listed call records one success or one failure under its
dependency and operation. A new client call adds its row there.

## Logging

A branch that changes what a request does — a refusal, a redirect away from the
normal next page, a retry or a fallback — logs once through `request.logger`,
so the line carries the request's trace id. The message is fixed text and the
context goes in the fields CDP keeps, as the workspace's
`docs/best-practices/logging.md` maps them: the journey id as `event.reference`
(written through `eventFields`), the reason as `event.reason`, and every other
value the decision turned on in `tenant.message`, written
`<name> <value>, <name> <value>` by `tenantFields`. A journey line carries the
organisation as `tenant.id` only where its code passes an `organisationId`:
"Amendment started", "Confirmation refused", "Declaration refused" and "New
notification opened". Every other journey line writes no `tenant.id`. A
records-layer backend refusal ("Backend refused request", "Backend refusal code
could not be read", "Backend refused fulfilment read") also carries the
signed-in user as `user.id`, read with the organisation from the request's store
that `runInRequestContext` enters. Log a caught error as `{ err }`, never only
its message.

A refusal of the user's own input logs nothing: one the user can correct on the
form as rendered (a blank answer, a typed value that fails its rule, or a
choice the form offers that the page then refuses). Every other refusal that
shows the page again (a state refusal, a tampered post or an id the page does
not hold, a bare 400, another service refusing what this one accepted) calls
`kit.logRefusal(request, { ...details })` once, before it renders, whatever
status code it answers with. The line is info. It writes the journey id as
`event.reference` and a named `reason` as `event.reason`, and puts the error
codes and any other ids the branch decided on in `tenant.message`, as
`<name> <value>`.

Every line keeps to
[CDP's logging schema](https://github.com/DEFRA/cdp-documentation/blob/main/how-to/logging-json-schema.md),
which drops any other field without an error. `eventFields`,
`tenantFields`, `userFields` and `responseStatusFields` in
[`common/helpers/logging/log-fields.js`](../../common/helpers/logging/log-fields.js)
put the journey id and a refusal reason, the organisation and every other
value, the user and a dependency's status in their schema fields.
[`journeyLogArguments`](../../common/helpers/logging/journey-log-arguments.js)
writes a journey line through them: the journey id and reason as event fields,
an `organisationId` as `tenant.id` and every other value in `tenant.message`,
under the fixed message. A line written through `request.logger` for any
request except `/public`, `/health` and `/favicon.ico`, which write no request
lines, also carries `url.path`, `http.request.method` and `http.request.id`,
which the logger's mixin adds from a record of the request the logger logs for
([`request-log-fields.js`](../../common/helpers/logging/request-log-fields.js)).
The mixin adds `trace.id` to any line written while a traced request is
handled.
The logger the tests record with fails the test on a line CDP's log pipeline
would not keep whole.

`fieldErrors` is an optional map of field key to the message the page shows; it
fills `errorCodes` (the keys, never the messages). The
[check answers Continue](../sets/high-risk-plants/journeys/linear/features/check-answers/controller.js)
with sections still unanswered passes it, because the user cannot correct that
on the page. The
[commodities list removal](../sets/high-risk-plants/journeys/linear/features/commodities/list/list.controller.js)
of a line that is out of range is the example of a refusal that passes its
reason.

`kit.recoverableSave()` takes the request and logs every save fallback once at
warn, with the journey as `event.reference` and any ids the page passes it put in
`tenant.message`. `recoverableSave`
writes the fallback line; a page's fallback callback only builds the response.
A journey backend refusal is logged with its `err` and the journey as
`event.reference` where it is raised, and marked as logged, so the fallback
line leaves `err` out; any other caught error goes on the fallback line as
`err`. The error page's `catchAll` writes the 5xx `Request failed` line by the
same rule, so one refused call writes its stack once. Both skip a marked error
through `journeyLogArguments`, which leaves `err` out with `errFieldUnlessLogged` in
[`common/helpers/logging/logged-error.js`](../../common/helpers/logging/logged-error.js).

A refusal answered by a redirect logs its own named line with the journey id
and the reason.

The canonical example is the declaration refusal in
[`declaration/controller.js`](../sets/high-risk-plants/journeys/linear/features/declaration/controller.js):

```js
request.logger.info(
  ...journeyLogArguments(
    {
      journeyId: journey.journeyId,
      organisationId: organisationIdOf(request),
      reason,
      concurrencyToken: journey.concurrencyToken
    },
    'Declaration refused'
  )
)
```

`reason` is one of the `DECLARATION_REFUSAL` values, written as
`event.reason`, so support can filter on each reason by name.

Nothing logs a request or response body at INFO. A response of 500 or above is
logged once, by `catchAll` in
[`common/helpers/errors.js`](../../common/helpers/errors.js), with the error,
its status as `http.response.status_code` and the journey as
`event.reference`.
