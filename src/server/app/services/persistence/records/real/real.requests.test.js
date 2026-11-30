import { beforeEach, describe, expect, it } from 'vitest'
import { fetchMock } from '../../../../../common/test-helpers/dependency-answers.js'
import {
  AMEND,
  DELETED,
  DRAFT,
  SUBMITTED
} from '../../../../engine/persistence/records.js'
import {
  decodePersistedFulfilment,
  encodeEvaluatorFulfilments
} from '../fulfilment-codec/index.js'
import { fulfilmentToNotification } from '../mapper.js'
import { isRecoverableBackendError } from '../errors.js'
<<<<<<< HEAD
import { enterOrganisationIdForTests } from '../../../../../common/helpers/organisation-id.js'
import { logger } from './http/get-fulfilment.js'
=======
import { isErrorLogged } from '../../../../../common/helpers/logging/logged-error.js'
import { BACKEND_REFUSAL_LOG_MESSAGE } from './http/send.js'
import {
  ECS_PLATFORM_FIELDS,
  recordEcsLogLines
} from '../../../../../common/test-helpers/ecs-log-lines.js'
>>>>>>> upstream/main
import { mapStatus, records } from './index.js'

fetchMock.enableMocks()

const SCALAR_FIELD_ID = '40a5f607-1829-4c3d-8abc-06d7e8f9a0b2'
const ITEM_COUNT_ID = '41f60718-192a-4d4e-8bcd-17e8f9a0b1c3'

const snapshotOf = () => ({
  [SCALAR_FIELD_ID]: 'value-one',
  [ITEM_COUNT_ID]: { entry0: 5 }
})

const backendBaseUrl = 'http://localhost:8091'
const notificationsUrl = `${backendBaseUrl}/notifications`
const journeyId = 'REFERENCE-0001'
const createdAt = '2026-07-23T09:00:00'
const submittedTimestamp = '2026-07-23T10:00:00'
const actor = {
  id: '2100010101',
  source: 'dynamics-contact',
  userType: 'B2C',
  displayName: 'Example User',
  organisationId: '5900001',
  onBehalfOfOrganisationId: '5900002'
}

const canonical = ({
  referenceNumber = journeyId,
  fulfilments = [],
  status = 'DRAFT',
  submittedAt = null,
  concurrencyToken = 0
} = {}) => ({
  referenceNumber,
  fulfilments,
  status,
  created: createdAt,
  submittedAt,
  concurrencyToken
})

const jsonOf = (request) => request.clone().json()

<<<<<<< HEAD
describe('real records adapter — canonical fulfilment boundary', () => {
  beforeEach(() => {
    fetchMocker.resetMocks()
    enterOrganisationIdForTests('5900001')
  })
=======
const SERVICE_UNAVAILABLE = 'Service Unavailable'
>>>>>>> upstream/main

const ecsLog = recordEcsLogLines()

beforeEach(() => {
  fetchMock.resetMocks()
})

describe('real records adapter — canonical fulfilment boundary', () => {
  it('Should map every backend lifecycle status and reject contract drift', () => {
    expect(mapStatus('DRAFT')).toBe(DRAFT)
    expect(mapStatus('SUBMITTED')).toBe(SUBMITTED)
    expect(mapStatus('AMEND')).toBe(AMEND)
    expect(mapStatus('DELETED')).toBe(DELETED)
    expect(() => mapStatus('UNKNOWN')).toThrow(
      /Unknown backend fulfilment status "UNKNOWN"/
    )
  })

  it('Should create a notification via POST /notifications with an empty fulfilments payload', async () => {
    fetchMock.mockResponse(JSON.stringify(canonical()), { status: 200 })

    const created = await records.create()

    const requests = fetchMock.requests()
    expect(requests.map(({ method, url }) => ({ method, url }))).toEqual([
      { method: 'POST', url: notificationsUrl }
    ])
    expect(await jsonOf(requests[0])).toEqual({
      notification: { fulfilments: [] }
    })
    expect(created).toEqual({
      journeyId,
      status: DRAFT,
      createdAt,
      submittedAt: null,
      concurrencyToken: 0,
      fulfilment: {}
    })
  })

  it('Should include actor in the create request body when provided', async () => {
    fetchMock.mockResponse(JSON.stringify(canonical()), { status: 200 })

    await records.create(actor)

    expect(await jsonOf(fetchMock.requests()[0])).toEqual({
      notification: { fulfilments: [] },
      actor
    })
  })

  it('Should classify the adapter fetch failure shape, but not programming errors, as recoverable', async () => {
    fetchMock.mockResponse('Unavailable', {
      status: 503,
      statusText: SERVICE_UNAVAILABLE
    })

    let surfaced
    try {
      await records.create()
    } catch (error) {
      surfaced = error
    }

    expect(surfaced).toMatchObject({
      name: 'BackendRequestError',
      status: 503,
      statusText: SERVICE_UNAVAILABLE
    })
    expect(isRecoverableBackendError(surfaced)).toBe(true)
    expect(isRecoverableBackendError(new Error('plain failure'))).toBe(false)
    expect(
      isRecoverableBackendError(new TypeError('programming failure'))
    ).toBe(false)
  })

  it('Should load and decode the canonical persisted fulfilment directly', async () => {
    const encoded = [
      { obligationId: SCALAR_FIELD_ID, value: 'value-one' },
      {
        obligationId: ITEM_COUNT_ID,
        records: [{ fulfilmentId: 'entry0', value: 5 }]
      }
    ]
    fetchMock.mockResponse(JSON.stringify(canonical({ fulfilments: encoded })))

    const loaded = await records.load({ journeyId })

    const [request] = fetchMock.requests()
    expect(request.url).toBe(`${notificationsUrl}/${journeyId}/fulfilments`)
    expect(request.method).toBe('GET')
    expect(loaded.fulfilment).toEqual(decodePersistedFulfilment(encoded))
<<<<<<< HEAD
    expect(fetchMocker.requests()).toHaveLength(1)
=======
    expect(fetchMock.requests()).toHaveLength(1)
>>>>>>> upstream/main
  })

  it.each([
    [404, 'Not Found'],
    [403, 'Forbidden']
  ])(
    'Should return undefined when the fulfilment GET returns %s',
    async (status) => {
<<<<<<< HEAD
      fetchMocker.mockResponse('Refused', { status })

      const loaded = await records.load({ journeyId })

      const [request] = fetchMocker.requests()
=======
      fetchMock.mockResponse('Refused', { status })

      const loaded = await records.load({ journeyId })

      const [request] = fetchMock.requests()
>>>>>>> upstream/main
      expect(request.url).toBe(`${notificationsUrl}/${journeyId}/fulfilments`)
      expect(request.method).toBe('GET')
      expect(loaded).toBeUndefined()
    }
  )

<<<<<<< HEAD
  it('Should log the reference and organisation when the fulfilment GET returns 403', async () => {
    const warn = vi.spyOn(logger, 'warn').mockImplementation(() => {})
    fetchMocker.mockResponse('Forbidden', { status: 403 })

    const loaded = await records.load({ journeyId })

    expect(loaded).toBeUndefined()
    expect(warn).toHaveBeenCalledWith(
      'Backend refused fulfilment read for notification REFERENCE-0001, organisation 5900001'
    )
    warn.mockRestore()
  })

  it('Should not log when the fulfilment GET returns 404', async () => {
    const warn = vi.spyOn(logger, 'warn').mockImplementation(() => {})
    fetchMocker.mockResponse('Not Found', { status: 404 })
=======
  it('Should log the journey as event.reference, and the organisation and status in the message, when the fulfilment GET returns 403', async () => {
    fetchMock.mockResponse('Forbidden', { status: 403 })
>>>>>>> upstream/main

    const loaded = await records.load({ journeyId })

    expect(loaded).toBeUndefined()
<<<<<<< HEAD
    expect(warn).not.toHaveBeenCalled()
    warn.mockRestore()
=======
    expect(ecsLog.linesBesideExternalCalls()).toEqual([
      {
        ...ECS_PLATFORM_FIELDS,
        'log.level': 'warn',
        message:
          'Backend refused fulfilment read for organisation 5900001: 403',
        event: { reference: journeyId }
      }
    ])
  })

  it('Should write no line beside the external call when the fulfilment GET returns 404', async () => {
    fetchMock.mockResponse('Not Found', { status: 404 })

    const loaded = await records.load({ journeyId })

    expect(loaded).toBeUndefined()
    expect(ecsLog.linesBesideExternalCalls()).toEqual([])
  })
})

describe('real records adapter — backend refusals', () => {
  it('Should log a refused write with its error, and the journey as event.reference, and no other field', async () => {
    fetchMock.mockResponse('Unavailable', {
      status: 503,
      statusText: SERVICE_UNAVAILABLE
    })

    await expect(
      records.replaceFulfilment(journeyId, snapshotOf(), {
        known: { journeyId, status: DRAFT, concurrencyToken: 0 }
      })
    ).rejects.toThrow()

    expect(ecsLog.linesBesideExternalCalls()).toEqual([
      {
        ...ECS_PLATFORM_FIELDS,
        'log.level': 'warn',
        message: BACKEND_REFUSAL_LOG_MESSAGE,
        event: { reference: journeyId },
        error: {
          type: 'BackendRequestError',
          message:
            'plants-backend refused to replace notification: 503 Service Unavailable',
          stack_trace: expect.stringMatching(/^BackendRequestError: /)
        }
      }
    ])
  })

  it('Should reject a refused create marked as logged, and log it with its error and no event.reference', async () => {
    fetchMock.mockResponse(JSON.stringify({ code: 'NOT_ALLOWED' }), {
      status: 409,
      statusText: 'Conflict'
    })

    const surfaced = await records.create().catch((error) => error)

    expect(isErrorLogged(surfaced)).toBe(true)
    expect(ecsLog.linesBesideExternalCalls()).toEqual([
      {
        ...ECS_PLATFORM_FIELDS,
        'log.level': 'warn',
        message: BACKEND_REFUSAL_LOG_MESSAGE,
        error: {
          type: 'BackendRequestError',
          message:
            'plants-backend refused to create notification: 409 Conflict',
          code: 'NOT_ALLOWED',
          stack_trace: expect.stringMatching(/^BackendRequestError: /)
        }
      }
    ])
  })

  it('Should reject a 409 submit whose body is not JSON marked as logged and without a code or cause, and log the unread refusal code with its status then the refusal, each with its error and the journey as event.reference', async () => {
    fetchMock.mockResponse('Conflict', {
      status: 409,
      statusText: 'Conflict'
    })

    const surfaced = await records
      .submit(journeyId, actor)
      .catch((error) => error)

    expect(surfaced).toMatchObject({ name: 'BackendRequestError', status: 409 })
    expect(surfaced.code).toBeUndefined()
    expect(surfaced.cause).toBeUndefined()
    expect(isErrorLogged(surfaced)).toBe(true)
    expect(ecsLog.linesBesideExternalCalls()).toEqual([
      {
        ...ECS_PLATFORM_FIELDS,
        'log.level': 'warn',
        message: 'Backend refusal code could not be read',
        http: { response: { status_code: 409 } },
        event: { reference: journeyId },
        error: {
          type: 'SyntaxError',
          message: `Unexpected token 'C', "Conflict" is not valid JSON`,
          stack_trace: expect.stringMatching(/^SyntaxError: /)
        }
      },
      {
        ...ECS_PLATFORM_FIELDS,
        'log.level': 'warn',
        message: BACKEND_REFUSAL_LOG_MESSAGE,
        event: { reference: journeyId },
        error: {
          type: 'BackendRequestError',
          message:
            'plants-backend refused to submit notification: 409 Conflict',
          stack_trace: expect.stringMatching(/^BackendRequestError: /)
        }
      }
    ])
>>>>>>> upstream/main
  })
})

describe('real records adapter — fulfilment writes', () => {
<<<<<<< HEAD
  beforeEach(() => {
    fetchMocker.resetMocks()
    enterOrganisationIdForTests('5900001')
  })

=======
>>>>>>> upstream/main
  it('Should PUT the notification in a single call carrying both notification-shape fields and the fulfilments payload', async () => {
    const snapshot = snapshotOf()
    const encoded = encodeEvaluatorFulfilments(snapshot)
    fetchMock.mockResponse(
      JSON.stringify(canonical({ fulfilments: encoded })),
      { status: 200 }
    )

    const saved = await records.replaceFulfilment(journeyId, snapshot, {
      known: { journeyId, status: DRAFT, concurrencyToken: 3 }
    })

    const requests = fetchMock.requests()
    expect(requests.map(({ method, url }) => ({ method, url }))).toEqual([
      { method: 'PUT', url: `${notificationsUrl}/${journeyId}` }
    ])
    expect(await jsonOf(requests[0])).toEqual({
      notification: {
        referenceNumber: journeyId,
        concurrencyToken: 3,
        ...fulfilmentToNotification(snapshot, journeyId),
        fulfilments: encoded
      }
    })
    expect(saved.fulfilment).toEqual(snapshot)
  })

  it('Should throw when the notification PUT returns a non-ok status', async () => {
    fetchMock.mockResponse('Server Error', {
      status: 500,
      statusText: 'Internal Server Error'
    })

    await expect(
      records.replaceFulfilment(journeyId, snapshotOf(), {
        known: { journeyId, status: DRAFT, concurrencyToken: 0 }
      })
    ).rejects.toMatchObject({
      name: 'BackendRequestError',
      status: 500
    })
  })

  it('Should include actor on the notification PUT when provided', async () => {
    const snapshot = snapshotOf()
    const encoded = encodeEvaluatorFulfilments(snapshot)
    fetchMock.mockResponse(
      JSON.stringify(canonical({ fulfilments: encoded })),
      { status: 200 }
    )

    await records.replaceFulfilment(journeyId, snapshot, {
      known: { journeyId, status: DRAFT },
      actor
    })

    expect(await jsonOf(fetchMock.requests()[0])).toEqual({
      notification: {
        referenceNumber: journeyId,
        ...fulfilmentToNotification(snapshot, journeyId),
        fulfilments: encoded
      },
      actor
    })
  })

  it.each([
    [SUBMITTED, 'submitted'],
    [DELETED, 'deleted']
  ])('Should block writes to a %s journey', async (status, label) => {
    await expect(
      records.replaceFulfilment(
        journeyId,
        {},
        {
          known: { journeyId, status }
        }
      )
    ).rejects.toThrow(`is ${label} — writes blocked`)
    expect(fetchMock.requests()).toEqual([])
  })
})

describe('real records adapter — lifecycle and list', () => {
<<<<<<< HEAD
  beforeEach(() => {
    fetchMocker.resetMocks()
    enterOrganisationIdForTests('5900001')
  })

=======
>>>>>>> upstream/main
  it('Should POST every lifecycle transition to the notifications endpoint', async () => {
    fetchMock.mockResponses(
      [
        JSON.stringify(
          canonical({
            status: 'SUBMITTED',
            submittedAt: submittedTimestamp
          })
        ),
        { status: 200 }
      ],
      [
        JSON.stringify(
          canonical({ status: 'AMEND', submittedAt: submittedTimestamp })
        ),
        { status: 200 }
      ],
      [
        JSON.stringify(
          canonical({
            status: 'SUBMITTED',
            submittedAt: submittedTimestamp
          })
        ),
        { status: 200 }
      ]
    )

    const submitted = await records.submit(journeyId, actor)
    const amended = await records.amend(journeyId, actor)
    const restored = await records.cancelAmend(journeyId, actor)

    const requests = fetchMock.requests()
    expect(requests.map(({ method, url }) => ({ method, url }))).toEqual([
      { method: 'POST', url: `${notificationsUrl}/${journeyId}/submit` },
      { method: 'POST', url: `${notificationsUrl}/${journeyId}/amend` },
      { method: 'POST', url: `${notificationsUrl}/${journeyId}/cancel-amend` }
    ])
    expect(await jsonOf(requests[0])).toEqual(actor)
    expect(await jsonOf(requests[1])).toEqual(actor)
    expect(await jsonOf(requests[2])).toEqual(actor)
    expect(submitted.status).toBe(SUBMITTED)
    expect(submitted.submittedAt).toBe(submittedTimestamp)
    expect(amended.status).toBe(AMEND)
    expect(amended.submittedAt).toBeNull()
    expect(restored.status).toBe(SUBMITTED)
    expect(restored.submittedAt).toBe(submittedTimestamp)
  })

  it('Should copy with the source concurrencyToken as a query parameter (WYSIWYG guarantee)', async () => {
    const copiedJourneyId = 'REFERENCE-0002'
    fetchMock.mockResponse(
      JSON.stringify(
        canonical({ referenceNumber: copiedJourneyId, status: 'DRAFT' })
      ),
      { status: 201 }
    )

    const copied = await records.copy(journeyId, 7, actor)

    const [request] = fetchMock.requests()
    expect(request.url).toBe(
      `${notificationsUrl}/${journeyId}/copy?concurrencyToken=7`
    )
    expect(request.method).toBe('POST')
    expect(request.headers.has('Idempotency-Key')).toBe(false)
    expect(await jsonOf(request)).toEqual(actor)
    expect(copied).toMatchObject({
      journeyId: copiedJourneyId,
      status: DRAFT
    })
  })

  it('Should POST soft-delete with the actor as the body', async () => {
    fetchMock.mockResponse(JSON.stringify(canonical({ status: 'DELETED' })), {
      status: 200
    })

    const deleted = await records.softDelete(journeyId, actor)

    const requests = fetchMock.requests()
    expect(requests.map(({ method, url }) => ({ method, url }))).toEqual([
      { method: 'POST', url: `${notificationsUrl}/${journeyId}/soft-delete` }
    ])
    expect(requests[0].headers.has('Idempotency-Key')).toBe(false)
    expect(await jsonOf(requests[0])).toEqual(actor)
    expect(deleted.status).toBe(DELETED)
  })

  it('Should throw when the notifications list request returns a non-ok status', async () => {
    fetchMock.mockResponse('Server Error', {
      status: 500,
      statusText: 'Internal Server Error'
    })

    await expect(
      records.list({ page: 1, sort: 'createdAt,asc' })
    ).rejects.toMatchObject({
      name: 'BackendRequestError',
      status: 500
    })
  })

  it('Should pass an exact reference filter on the notifications list request', async () => {
    fetchMock.mockResponse(
      JSON.stringify({
        page: 1,
        size: 20,
        totalElements: 0,
        totalPages: 0,
        content: []
      })
    )

    await records.list({
      page: 1,
      sort: 'createdAt,asc',
      referenceNumber: journeyId
    })

    const [request] = fetchMock.requests()
    expect(request.url).toBe(
      `${notificationsUrl}?page=1&sort=createdAt%2Casc&referenceNumber=${journeyId}`
    )
    expect(request.method).toBe('GET')
  })

  it('Should carry the submission timestamp of a submitted list row', async () => {
    fetchMock.mockResponse(
      JSON.stringify({
        page: 1,
        size: 20,
        totalElements: 1,
        totalPages: 1,
        content: [
          canonical({ status: 'SUBMITTED', submittedAt: submittedTimestamp })
        ]
      })
    )

    const listed = await records.list({ page: 1 })

    expect(listed.rows[0]).toMatchObject({
      journeyId,
      status: SUBMITTED,
      createdAt,
      submittedAt: submittedTimestamp
    })
  })
})
