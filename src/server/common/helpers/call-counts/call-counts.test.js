import hapi from '@hapi/hapi'
<<<<<<< HEAD
import { vi } from 'vitest'

import { config } from '../../../../config/config.js'
import { readEmfDocuments } from '../../test-helpers/emf-documents.js'
import { restoreConfigAfterEach } from '../../test-helpers/restore-config-after-each.js'
import {
  callCounts,
  countBackendCall,
=======

import { config } from '../../../../config/config.js'
import { BACKEND_DEPENDENCY } from '../backend-client/backend-dependency.js'
import {
  callCounts,
>>>>>>> upstream/main
  countExternalCall,
  countSessionResolution
} from './call-counts.js'
import { callCountsRoutes } from './call-counts-routes.js'
import { clearCallCountTotals } from './call-count-totals.js'
import { statusCodes } from '../../constants/status-codes.js'

const ROUTE_PATH = '/some-page'
<<<<<<< HEAD
const CALL_FREE_ROUTE_PATH = '/page-without-calls'
const METRICS_ENABLED_KEY = 'callCounts.metrics.enabled'
const NAMESPACE_KEY = 'metrics.namespace'
=======
const BACKEND_READ = {
  dependency: BACKEND_DEPENDENCY,
  operation: 'get-fulfilment'
}
>>>>>>> upstream/main

const buildServer = async () => {
  const server = hapi.server()
  await server.register([callCounts, callCountsRoutes])
  server.route([
    {
      method: 'GET',
      path: ROUTE_PATH,
      handler: (request) => {
<<<<<<< HEAD
        countBackendCall()
        countBackendCall()
=======
        countExternalCall(BACKEND_READ)
        countExternalCall(BACKEND_READ)
>>>>>>> upstream/main
        countExternalCall({ dependency: 'defra-id', operation: 'jwks' })
        countSessionResolution(request)
        return 'page'
      }
    },
    { method: 'GET', path: '/health', handler: () => 'ok' },
    {
      method: 'GET',
      path: `${config.get('assetPath')}/{param*}`,
      handler: () => 'asset'
    }
  ])
  return server
}

const readTotals = async (server) => {
  const { result } = await server.inject({ method: 'GET', url: '/call-counts' })
  return result
}

describe('call counts', () => {
  let server

  beforeEach(async () => {
    clearCallCountTotals()
    server = await buildServer()
  })

  afterEach(async () => {
    await server.stop({ timeout: 0 })
  })

  test('adds up the calls a route made while handling a page request', async () => {
    await server.inject({ method: 'GET', url: ROUTE_PATH })

    const { totals, routes } = await readTotals(server)

<<<<<<< HEAD
=======
    const oneRequestsExternalCalls = {
      'plants-backend': { 'get-fulfilment': 2 },
      'defra-id': { jwks: 1 }
    }
>>>>>>> upstream/main
    expect(routes).toEqual([
      {
        method: 'get',
        path: ROUTE_PATH,
        pageRequests: 1,
        backendCalls: 2,
        sessionResolutions: 1,
<<<<<<< HEAD
        externalCalls: { 'defra-id': { jwks: 1 } }
=======
        externalCalls: oneRequestsExternalCalls
>>>>>>> upstream/main
      }
    ])
    expect(totals).toEqual({
      pageRequests: 1,
      backendCalls: 2,
      sessionResolutions: 1,
<<<<<<< HEAD
      externalCalls: { 'defra-id': { jwks: 1 } }
=======
      externalCalls: oneRequestsExternalCalls
>>>>>>> upstream/main
    })
  })

  test('adds two requests to one route together', async () => {
    await server.inject({ method: 'GET', url: ROUTE_PATH })
    await server.inject({ method: 'GET', url: ROUTE_PATH })

    const { routes } = await readTotals(server)

    expect(routes).toHaveLength(1)
    expect(routes[0]).toEqual(
      expect.objectContaining({
        pageRequests: 2,
        backendCalls: 4,
        sessionResolutions: 2,
<<<<<<< HEAD
        externalCalls: { 'defra-id': { jwks: 2 } }
=======
        externalCalls: {
          'plants-backend': { 'get-fulfilment': 4 },
          'defra-id': { jwks: 2 }
        }
>>>>>>> upstream/main
      })
    )
  })

<<<<<<< HEAD
  test('never counts the health check or the call counts endpoint', async () => {
=======
  test('never counts the health check, static assets or the call counts endpoint', async () => {
>>>>>>> upstream/main
    await server.inject({ method: 'GET', url: '/health' })
    await server.inject({
      method: 'GET',
      url: `${config.get('assetPath')}/app.css`
    })
    await readTotals(server)

    const { totals, routes } = await readTotals(server)

    expect(totals.pageRequests).toBe(0)
    expect(routes).toEqual([])
  })

<<<<<<< HEAD
  describe('page request metrics', () => {
    restoreConfigAfterEach([METRICS_ENABLED_KEY, NAMESPACE_KEY])
    let logSpy

    beforeEach(() => {
      config.set(NAMESPACE_KEY, 'test-namespace')
      logSpy = vi.spyOn(console, 'log').mockImplementation(() => {})
      server.route({
        method: 'GET',
        path: CALL_FREE_ROUTE_PATH,
        handler: () => 'page'
      })
    })

    afterEach(() => {
      vi.restoreAllMocks()
    })

    test('writes a page request metric only when callCounts.metrics.enabled is on', async () => {
      config.set(METRICS_ENABLED_KEY, true)
      await server.inject({ method: 'GET', url: ROUTE_PATH })
      await vi.waitFor(() => expect(readEmfDocuments(logSpy)).toHaveLength(1))

      config.set(METRICS_ENABLED_KEY, false)
      await server.inject({ method: 'GET', url: ROUTE_PATH })
      config.set(METRICS_ENABLED_KEY, true)
      await server.inject({ method: 'GET', url: CALL_FREE_ROUTE_PATH })
      await vi.waitFor(() => expect(readEmfDocuments(logSpy)).toHaveLength(2))

      expect(
        readEmfDocuments(logSpy).map((document) => ({
          kind: document['request.kind'],
          backendCalls: document['page.request.backend.calls'],
          sessionResolutions: document['page.request.session.resolutions']
        }))
      ).toEqual([
        { kind: 'page', backendCalls: 2, sessionResolutions: 1 },
        { kind: 'page', backendCalls: 0, sessionResolutions: 0 }
      ])
    })
  })

=======
>>>>>>> upstream/main
  test('DELETE clears the totals and restarts the since time', async () => {
    await server.inject({ method: 'GET', url: ROUTE_PATH })
    const before = await readTotals(server)

    await new Promise((resolve) => setTimeout(resolve, 5))
    const cleared = await server.inject({
      method: 'DELETE',
      url: '/call-counts'
    })
    const after = await readTotals(server)

    expect(cleared.statusCode).toBe(statusCodes.noContent)
    expect(after.totals.pageRequests).toBe(0)
    expect(after.routes).toEqual([])
    expect(after.since > before.since).toBe(true)
  })

<<<<<<< HEAD
  test('counting outside any request does nothing and does not throw', () => {
    expect(() => {
      countBackendCall()
=======
  test('counting a call or a session read outside any request does not throw', () => {
    expect(() => {
      countExternalCall(BACKEND_READ)
>>>>>>> upstream/main
      countExternalCall({ dependency: 'defra-id', operation: 'jwks' })
      countSessionResolution({})
      countSessionResolution(undefined)
    }).not.toThrow()
  })
})
