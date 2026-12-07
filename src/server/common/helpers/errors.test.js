import Boom from '@hapi/boom'
import { vi } from 'vitest'

import { catchAll } from './errors.js'
import { createServer } from '../../server.js'
import { statusCodes } from '../constants/status-codes.js'
import { mockOidcConfig } from '../test-helpers/mock-oidc-config.js'
import { referenceDataUnavailable } from '../../app/services/reference-data-unavailable.js'
import { loggedBackendRefusal, stubH } from '../../app/engine/test-support.js'
import {
  ECS_PLATFORM_FIELDS,
  recordingLogger
} from '../test-helpers/ecs-log-lines.js'

vi.mock('../../../auth/get-oidc-config.js', () => ({
  getOidcConfig: vi.fn(() => Promise.resolve(mockOidcConfig))
}))

describe('#errors', () => {
  let server

  beforeAll(async () => {
    server = await createServer()
    server.route({
      method: 'GET',
      path: '/test/programming-error',
      options: { auth: false },
      handler: () => {
        throw new TypeError('programming failure')
      }
    })
    server.route({
      method: 'GET',
      path: '/test/service-unavailable',
      options: { auth: false },
      handler: () => {
        throw Boom.serverUnavailable()
      }
    })
    await server.initialize()
  })

  afterAll(async () => {
    await server.stop({ timeout: 0 })
  })

  test('Should provide expected Not Found page', async () => {
    const { result, statusCode } = await server.inject({
      method: 'GET',
      url: '/non-existent-path'
    })

    expect(result).toEqual(
      expect.stringContaining(
        'Page not found - Import notification service - GOV.UK'
      )
    )
    expect(statusCode).toBe(statusCodes.notFound)
  })

  test('Should render an unexpected programming error in the shared layout without the recoverable banner', async () => {
    const { result, statusCode } = await server.inject({
      method: 'GET',
      url: '/test/programming-error'
    })

    expect(statusCode).toBe(statusCodes.internalServerError)
    expect(result).toEqual(
      expect.stringContaining(
        'Something went wrong - Import notification service - GOV.UK'
      )
    )
    expect(result).toEqual(expect.stringContaining('>500</h1>'))
    expect(result).not.toEqual(
      expect.stringContaining('Try again in a few minutes.')
    )
  })

  test('Should serve the shared error page as a 503 when a service behind the page is unavailable', async () => {
    const { result, statusCode } = await server.inject({
      method: 'GET',
      url: '/test/service-unavailable'
    })

    expect(statusCode).toBe(statusCodes.serviceUnavailable)
    expect(result).toEqual(
      expect.stringContaining(
        'Something went wrong - Import notification service - GOV.UK'
      )
    )
    expect(result).toEqual(expect.stringContaining('>503</h1>'))
  })
})

describe('#catchAll', () => {
  const errorPage = 'shared/error'
  const REQUEST_FAILED_MESSAGE = 'Request failed'
  const JOURNEY_ID = 'journey-1'
  const boomRequest = (response, params = {}) => ({
    response,
    params,
    logger: recordingLogger()
  })
  const mockRequest = (statusCode, params) =>
    boomRequest(Boom.boomify(new Error('Page failed'), { statusCode }), params)
  const requestFailedLine = (statusCode, fields) => ({
    ...ECS_PLATFORM_FIELDS,
    'log.level': 'error',
    message: REQUEST_FAILED_MESSAGE,
    http: { response: { status_code: statusCode } },
    ...fields
  })

  const expectedContext = (pageTitle, heading) =>
    expect.objectContaining({
      pageTitle,
      heading,
      message: pageTitle,
      recoverableError: false
    })

  test.each([
    [statusCodes.notFound, 'Page not found'],
    [statusCodes.forbidden, 'Forbidden'],
    [statusCodes.unauthorized, 'You need to sign in to view this page'],
    [statusCodes.badRequest, 'There is a problem with your request'],
    [statusCodes.imATeapot, 'Something went wrong']
  ])(
    'Should render the %i page titled "%s" and log nothing',
    (statusCode, pageTitle) => {
      const request = mockRequest(statusCode)
      const h = stubH(request)

      catchAll(request, h)

      expect(request.logger.entries).toEqual([])
      expect(h.captured.view).toMatchObject({
        view: errorPage,
        context: expectedContext(pageTitle, statusCode),
        statusCode
      })
    }
  )

  test('Should provide expected "Something went wrong" page and log the error with its status and journey id for internalServerError', () => {
    const request = mockRequest(statusCodes.internalServerError, {
      journeyId: JOURNEY_ID
    })
    const h = stubH(request)

    catchAll(request, h)

    expect(request.logger.entries).toEqual([
      requestFailedLine(statusCodes.internalServerError, {
        event: { reference: JOURNEY_ID },
        error: {
          type: 'Error',
          message: 'Page failed',
          stack_trace: expect.stringMatching(/^Error: Page failed\n/)
        }
      })
    ])
    expect(h.captured.view).toMatchObject({
      view: errorPage,
      context: expectedContext(
        'Something went wrong',
        statusCodes.internalServerError
      ),
      statusCode: statusCodes.internalServerError
    })
  })

  test('Should log a refusal already logged where it was raised with the page status and journey id and no error', () => {
    const request = boomRequest(
      Boom.boomify(loggedBackendRefusal('submit-notification')),
      { journeyId: JOURNEY_ID }
    )

    catchAll(request, stubH(request))

    expect(request.logger.entries).toEqual([
      requestFailedLine(statusCodes.internalServerError, {
        event: { reference: JOURNEY_ID }
      })
    ])
  })

  test('Should log a reference data outage once, with its cause in the error and its dataset in the message', () => {
    const cause = new Error('connect ECONNREFUSED')
    const request = boomRequest(referenceDataUnavailable('countries', cause))

    catchAll(request, stubH(request))

    expect(request.logger.entries).toEqual([
      requestFailedLine(statusCodes.serviceUnavailable, {
        message: `${REQUEST_FAILED_MESSAGE} for dataset countries`,
        error: {
          type: 'Error',
          message: 'Reference data unavailable',
          stack_trace: expect.stringMatching(
            /^Error: Reference data unavailable\n[\s\S]*caused by: Error: connect ECONNREFUSED/
          )
        }
      })
    ])
  })

  test('Should leave non-Boom responses untouched', () => {
    const request = {
      response: { statusCode: 302 },
      logger: recordingLogger()
    }
    const h = stubH(request)

    const result = catchAll(request, h)

    expect(result).toBe(h.continue)
    expect(h.captured.view).toBeUndefined()
  })
})
