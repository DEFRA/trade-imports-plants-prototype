import { AsyncLocalStorage } from 'node:async_hooks'

<<<<<<< HEAD
import { config } from '../../../../config/config.js'
import { addPageRequest, isPageRequest } from './call-count-totals.js'
import { recordPageRequestInBackground } from '../metrics/page-request-metrics.js'
=======
import { addPageRequest, isPageRequest } from './call-count-totals.js'
>>>>>>> upstream/main

const PLUGIN_NAME = 'call-counts'

const storage = new AsyncLocalStorage()

/**
 * Starts the counts for one request.
 *
<<<<<<< HEAD
 * @returns {{ backendCalls: number, sessionResolutions: number, externalCalls: Record<string, Record<string, number>> }} zeroed counts
 */
export const newCallCounts = () => ({
  backendCalls: 0,
=======
 * @returns {{ sessionResolutions: number, externalCalls: Record<string, Record<string, number>> }} zeroed counts
 */
export const newCallCounts = () => ({
>>>>>>> upstream/main
  sessionResolutions: 0,
  externalCalls: {}
})

/**
 * Finds the counts a request is accumulating.
 *
 * @param {import('@hapi/hapi').Request} request - the request
 * @returns {ReturnType<typeof newCallCounts> | undefined} the counts, or undefined when the plugin did not see the request
 */
export const callCountsOf = (request) => request?.plugins?.[PLUGIN_NAME]

<<<<<<< HEAD
/** Counts one call to the journey backend against the request in progress. */
export const countBackendCall = () => {
  const counts = storage.getStore()
  if (counts) {
    counts.backendCalls += 1
  }
}

/**
 * Counts one call to a system outside the INS boundary against the request in progress.
=======
/**
 * Counts one call to a dependency against the request in progress, by
 * dependency and operation.
>>>>>>> upstream/main
 *
 * @param {{ dependency: string, operation: string }} externalCall - the call, as the metric contract names it
 */
export const countExternalCall = ({ dependency, operation }) => {
  const counts = storage.getStore()
  if (!counts) {
    return
  }
  const operations = counts.externalCalls[dependency] ?? {}
  counts.externalCalls[dependency] = {
    ...operations,
    [operation]: (operations[operation] ?? 0) + 1
  }
}

/**
<<<<<<< HEAD
 * Counts one read of the signed-in session record.
 * Takes the request because a view renders outside the request's async context.
=======
 * Counts one read of the signed-in session record against the given request.
>>>>>>> upstream/main
 *
 * @param {import('@hapi/hapi').Request} request - the request the session is read for
 */
export const countSessionResolution = (request) => {
  const counts = callCountsOf(request)
  if (counts) {
    counts.sessionResolutions += 1
  }
}

<<<<<<< HEAD
// Same pattern as @defra/hapi-tracing: wrapping hapi's private cycle methods is
// the only way to keep a request's store alive through the lifecycle.
const wrapCycle = (request, cycle, counts) => {
=======
const bindCountsToCycle = (request, cycle, counts) => {
>>>>>>> upstream/main
  const requestCycle = request[cycle].bind(request)
  request[cycle] = () => storage.run(counts, requestCycle)
}

const countRequest = (request, h) => {
  const counts = newCallCounts()
  request.plugins[PLUGIN_NAME] = counts
<<<<<<< HEAD
  wrapCycle(request, '_lifecycle', counts)
  wrapCycle(request, '_postCycle', counts)
=======
  bindCountsToCycle(request, '_lifecycle', counts)
  bindCountsToCycle(request, '_postCycle', counts)
>>>>>>> upstream/main
  return h.continue
}

const totalFinishedRequest = (request) => {
  const counts = callCountsOf(request)
  if (!counts || !isPageRequest(request.route.path)) {
    return
  }
  addPageRequest({
    method: request.method,
    path: request.route.path,
    counts
  })
<<<<<<< HEAD
  if (config.get('callCounts.metrics.enabled')) {
    recordPageRequestInBackground(counts)
  }
=======
>>>>>>> upstream/main
}

export const callCounts = {
  plugin: {
    name: PLUGIN_NAME,
    register(server) {
      server.ext('onRequest', countRequest)
      server.events.on('response', totalFinishedRequest)
    }
  }
}
