import { recordExternalCallInBackground } from '../server/common/helpers/metrics/external-call-metrics.js'
import { DEFRA_ID_CALLS } from './defra-id-calls.js'

<<<<<<< HEAD
const STARTED_AT = 'defraIdTokenExchangeStartedAt'
=======
export const TOKEN_EXCHANGE_STARTED_AT_KEY = 'defraIdTokenExchangeStartedAt'
>>>>>>> upstream/main

/**
 * Stamps the start of the token exchange when Bell looks up the token endpoint.
 *
 * @param {string} tokenEndpoint - Defra ID's token endpoint
 * @returns {(request: object) => string} a `provider.token` function that stamps the start and returns the endpoint
 */
export const timeTokenExchange = (tokenEndpoint) => (request) => {
<<<<<<< HEAD
  request.app[STARTED_AT] = performance.now()
=======
  request.app[TOKEN_EXCHANGE_STARTED_AT_KEY] = performance.now()
>>>>>>> upstream/main
  return tokenEndpoint
}

/**
 * Records the token exchange Bell made for this request.
 *
 * @param {object} request - the sign-in callback request
 */
export const recordTokenExchange = (request) => {
<<<<<<< HEAD
  const startedAt = request.app?.[STARTED_AT]
=======
  const startedAt = request.app?.[TOKEN_EXCHANGE_STARTED_AT_KEY]
>>>>>>> upstream/main
  if (startedAt === undefined) {
    return
  }
  recordExternalCallInBackground(DEFRA_ID_CALLS.tokenExchange, {
    durationMs: performance.now() - startedAt,
    failed: !request.auth.isAuthenticated
  })
}
