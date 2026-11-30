<<<<<<< HEAD
import { beforeEach, describe, expect, it, vi } from 'vitest'
import createFetchMock from 'vitest-fetch-mock'
=======
import { beforeEach, describe, expect, it } from 'vitest'
import { fetchMock } from '../../common/test-helpers/dependency-answers.js'
>>>>>>> upstream/main
import {
  cancelAmendJourney,
  copyJourney,
  currentJourney,
  amendJourney,
  listKnownJourneys,
  replaceJourneyFulfilment,
  flowOnlyAnswersCookie,
  knownJourneysCookie,
  registerJourneyCookie,
  softDeleteJourney,
  startJourney
} from './journey.js'
import { store } from './store.js'
import { configureRecords } from './persistence/records.js'
import { configureSession } from './persistence/session.js'
import { configureReadyForCheckYourAnswers, get } from './read.js'
import { records as recordsStub } from '../services/persistence/records/stub/index.js'
import { records as recordsReal } from '../services/persistence/records/real/index.js'
import { notificationsUrl } from '../services/persistence/records/real/config.js'
import { encodeEvaluatorFulfilments } from '../services/persistence/records/fulfilment-codec/index.js'
import { assembleFulfilments } from '../bridge/assemble-fulfilments.js'
import { session as sessionStub } from '../services/persistence/session/stub.js'
import {
  authenticatedActor,
  authenticatedCredentials,
  backendJourneyId,
  backendNotification,
  journeyRequest,
  recordingH
} from './test-support.js'
import {
  organisationIdOf,
  withOrganisationId
} from '../../common/helpers/organisation-id.js'
import { obligationSet } from '../model/obligations/manifest.js'
import {
  FLOW_ONLY_KEY,
  SET_BASE,
  SET_ID,
  VALUE_ONE,
  VALUE_TWO
} from '../../../../test/fixtures/index.js'

const { scalarField } = obligationSet()

<<<<<<< HEAD
const fetchMocker = createFetchMock(vi)
fetchMocker.enableMocks()
=======
fetchMock.enableMocks()
>>>>>>> upstream/main

const jsonOf = (request) => request.clone().json()

const submittedJourney = async () => {
  const journey = await store.create()
  await store.submit(journey.journeyId)
  return journey.journeyId
}

const useStubRecords = async () => {
  configureRecords(SET_ID, recordsStub)
  configureSession(SET_ID, sessionStub)
  configureReadyForCheckYourAnswers(SET_ID, () => false)
  await store.clear()
}

describe('#currentJourney', () => {
  beforeEach(useStubRecords)

  it('Should create only through startJourney and add the real record id to the known list', async () => {
    const h = recordingH()
    const journey = await startJourney(
      journeyRequest(undefined, { knownJourneyIds: [] }),
      h
    )

    expect(await store.has(journey.journeyId)).toBe(true)
    expect(h.cookies[knownJourneysCookie()]).toEqual([journey.journeyId])
  })

  it('Should resolve two URL-selected journeys independently in one shared session', async () => {
    const journeyA = await store.create()
    const journeyB = await store.create()
    await store.seedAnswers(journeyA.journeyId, { scalarField: VALUE_ONE })
    await store.seedAnswers(journeyB.journeyId, { scalarField: VALUE_TWO })
    const known = [journeyA.journeyId, journeyB.journeyId]

    const loadedA = await currentJourney(
      journeyRequest(journeyA.journeyId, { knownJourneyIds: known }),
      recordingH()
    )
    const loadedB = await currentJourney(
      journeyRequest(journeyB.journeyId, { knownJourneyIds: known }),
      recordingH()
    )

    expect(loadedA.fulfilment).toEqual({ [scalarField.id]: VALUE_ONE })
    expect(loadedB.fulfilment).toEqual({ [scalarField.id]: VALUE_TWO })
  })

  it('Should assemble each URL-selected journey answers with its own flow-only state', async () => {
    const journeyA = await store.create()
    const journeyB = await store.create()
    await store.seedAnswers(journeyA.journeyId, { scalarField: VALUE_ONE })
    await store.seedAnswers(journeyB.journeyId, { scalarField: VALUE_TWO })
    const known = [journeyA.journeyId, journeyB.journeyId]
    const flowOnly = {
      [journeyA.journeyId]: { [FLOW_ONLY_KEY]: 'confirmed' },
      [journeyB.journeyId]: { [FLOW_ONLY_KEY]: '' }
    }
    const requestA = journeyRequest(journeyA.journeyId, {
      knownJourneyIds: known
    })
    const requestB = journeyRequest(journeyB.journeyId, {
      knownJourneyIds: known
    })
    requestA.state[flowOnlyAnswersCookie()] = flowOnly
    requestB.state[flowOnlyAnswersCookie()] = flowOnly

    const viewA = await get(requestA, recordingH())
    const viewB = await get(requestB, recordingH())

    expect(viewA.answers).toMatchObject({
      scalarField: VALUE_ONE,
      [FLOW_ONLY_KEY]: 'confirmed'
    })
    expect(viewB.answers).toMatchObject({
      scalarField: VALUE_TWO,
      [FLOW_ONLY_KEY]: ''
    })
  })

  it('Should return Boom 404 for an id-less or unknown journey URL', async () => {
    const known = ['known-but-not-requested']

    await expect(
      currentJourney(
        journeyRequest(undefined, { knownJourneyIds: known }),
        recordingH()
      )
    ).rejects.toMatchObject({
      isBoom: true,
      output: { statusCode: 404 }
    })
    await expect(
      currentJourney(
        journeyRequest('unknown', { knownJourneyIds: known }),
        recordingH()
      )
    ).rejects.toMatchObject({
      isBoom: true,
      output: { statusCode: 404 }
    })
  })

  it('Should 404 a known id whose persisted record no longer exists', async () => {
    await expect(
      currentJourney(
        journeyRequest('gone-1234', { knownJourneyIds: ['gone-1234'] }),
        recordingH()
      )
    ).rejects.toMatchObject({
      isBoom: true,
      output: { statusCode: 404 }
    })
  })

  it('Should load a referenced journey the session does not yet know, record it as known and log the registration once', async () => {
    const journey = await store.create()
    const h = recordingH()
    const request = journeyRequest(journey.journeyId, { knownJourneyIds: [] })

    const loaded = await currentJourney(request, h)

    expect(loaded.journeyId).toBe(journey.journeyId)
    expect(h.cookies[knownJourneysCookie()]).toContain(journey.journeyId)
    expect(request.logger.entries).toEqual([
      {
        level: 'info',
        fields: { journeyId: journey.journeyId },
        message: 'Notification added to the known journeys of this session'
      }
    ])
  })
})

describe('#amendJourney', () => {
  beforeEach(useStubRecords)

  it('Should open a submitted notification the session has not opened for amending and add it to the known list', async () => {
    const journeyId = await submittedJourney()
    const h = recordingH()

    const editable = await amendJourney(
      journeyRequest(journeyId, { knownJourneyIds: [] }),
      h,
      journeyId
    )

    expect(editable.status).toBe('amend')
    expect((await store.get(journeyId)).status).toBe('amend')
    expect(h.cookies[knownJourneysCookie()]).toEqual([journeyId])
  })

  it('Should refuse a deleted notification, leave it deleted and log the refusal once with its status', async () => {
    const journey = await store.create()
    await recordsStub.softDelete(journey.journeyId)
    const request = journeyRequest(journey.journeyId, {
      knownJourneyIds: [journey.journeyId]
    })

    const editable = await amendJourney(
      request,
      recordingH(),
      journey.journeyId
    )

    expect(editable).toBeUndefined()
    expect((await store.get(journey.journeyId)).status).toBe('deleted')
    expect(request.logger.entries).toEqual([
      {
        level: 'info',
        fields: {
          journeyId: journey.journeyId,
          reason: 'not-editable',
          status: 'deleted'
        },
        message: 'Amend refused'
      }
    ])
  })
})

describe('#amendJourney against the backend', () => {
  beforeEach(() => {
    configureRecords(SET_ID, recordsReal)
    configureSession(SET_ID, sessionStub)
<<<<<<< HEAD
    fetchMocker.resetMocks()
  })

  it('Should refuse an id the backend does not hold, log it and send no amend request', async () => {
    fetchMocker.mockResponse('Not Found', { status: 404 })
=======
    fetchMock.resetMocks()
  })

  it('Should refuse an id the backend does not hold, log it and send no amend request', async () => {
    fetchMock.mockResponse('Not Found', { status: 404 })
>>>>>>> upstream/main
    const request = journeyRequest(backendJourneyId, { knownJourneyIds: [] })

    const editable = await amendJourney(request, recordingH(), backendJourneyId)

    expect(editable).toBeUndefined()
    expect(
<<<<<<< HEAD
      fetchMocker.requests().map(({ method, url }) => ({ method, url }))
=======
      fetchMock.requests().map(({ method, url }) => ({ method, url }))
>>>>>>> upstream/main
    ).toEqual([
      {
        method: 'GET',
        url: `${notificationsUrl}/${backendJourneyId}/fulfilments`
      }
    ])
    expect(request.logger.entries).toEqual([
      {
        level: 'info',
        fields: { journeyId: backendJourneyId, reason: 'not-found' },
        message: 'Amend refused'
      }
    ])
  })
})

describe('#copyJourney', () => {
  beforeEach(useStubRecords)

  it('Should copy a session-known source into a new draft and remember both', async () => {
    const sourceId = await submittedJourney()
    const h = recordingH()

    const copied = await copyJourney(
      journeyRequest(sourceId, { knownJourneyIds: [sourceId] }),
      h,
      sourceId,
      'copy-key-123'
    )

    expect(copied.status).toBe('draft')
    expect((await store.get(copied.journeyId)).status).toBe('draft')
    expect(h.cookies[knownJourneysCookie()]).toEqual([
      sourceId,
      copied.journeyId
    ])
  })

  it('Should refuse a source the session does not know and register nothing', async () => {
    const sourceId = await submittedJourney()
    const h = recordingH()

    const copied = await copyJourney(
      journeyRequest(sourceId, { knownJourneyIds: [] }),
      h,
      sourceId,
      'copy-key-123'
    )

    expect(copied).toBeUndefined()
    expect(h.cookies).toEqual({})
  })
})

describe('#cancelAmendJourney and #softDeleteJourney', () => {
  beforeEach(useStubRecords)

  it('Should cancel an amendment only for a session-known journey', async () => {
    const knownId = await submittedJourney()
    const unknownId = await submittedJourney()
    await recordsStub.amend(knownId)
    await recordsStub.amend(unknownId)
    const request = journeyRequest(knownId, { knownJourneyIds: [knownId] })

    const restored = await cancelAmendJourney(request, recordingH(), knownId)
    const refused = await cancelAmendJourney(request, recordingH(), unknownId)

    expect(restored.status).toBe('submitted')
    expect((await store.get(knownId)).status).toBe('submitted')
    expect(refused).toBeUndefined()
    expect((await store.get(unknownId)).status).toBe('amend')
  })

  it('Should soft-delete only a session-known journey', async () => {
    const knownJourney = await store.create()
    const unknownJourney = await store.create()
    const request = journeyRequest(knownJourney.journeyId)

    const deleted = await softDeleteJourney(
      request,
      recordingH(),
      knownJourney.journeyId
    )
    const refused = await softDeleteJourney(
      request,
      recordingH(),
      unknownJourney.journeyId
    )

    expect(deleted.status).toBe('deleted')
    expect((await store.get(knownJourney.journeyId)).status).toBe('deleted')
    expect(refused).toBeUndefined()
    expect((await store.get(unknownJourney.journeyId)).status).toBe('draft')
  })
})

describe('#listKnownJourneys', () => {
  beforeEach(useStubRecords)

  it("Should list only the session's known journeys", async () => {
    const knownJourney = await store.create()
    await store.create()
    const request = journeyRequest(knownJourney.journeyId)

    const { rows } = await listKnownJourneys(request, { page: 1 })

    expect(rows.map((row) => row.journeyId)).toEqual([knownJourney.journeyId])
  })
})

describe('#listKnownJourneys against the backend', () => {
  beforeEach(() => {
    configureRecords(SET_ID, recordsReal)
<<<<<<< HEAD
    fetchMocker.resetMocks()
  })

  it('Should request the page asked for with the organisation header', async () => {
    fetchMocker.mockResponse(
=======
    fetchMock.resetMocks()
  })

  it('Should request the page asked for with the organisation header', async () => {
    fetchMock.mockResponse(
>>>>>>> upstream/main
      JSON.stringify({
        page: 2,
        size: 20,
        totalElements: 0,
        totalPages: 0,
        content: []
      })
    )

    const request = journeyRequest(backendJourneyId, {
      knownJourneyIds: [backendJourneyId],
      auth: {
        isAuthenticated: true,
        credentials: {
          ...authenticatedCredentials,
          organisationId: '5900042',
          currentRelationshipId: '5900009'
        }
      }
    })

    await withOrganisationId(organisationIdOf(request), async () => {
      await listKnownJourneys(request, { page: 2 })
    })

<<<<<<< HEAD
    const [backendRequest] = fetchMocker.requests()
    expect(backendRequest.url).toBe(
      `${notificationsUrl}?page=2&sort=arrivalDate,desc`
=======
    const [backendRequest] = fetchMock.requests()
    expect(backendRequest.url).toBe(
      `${notificationsUrl}?page=2&sort=arrivalDate%2Cdesc`
>>>>>>> upstream/main
    )
    expect(backendRequest.headers.get('Trade-Imports-Organisation-Id')).toBe(
      '5900042'
    )
  })
})

describe('backend requests carry the authenticated actor', () => {
  beforeEach(() => {
    configureRecords(SET_ID, recordsReal)
    configureSession(SET_ID, sessionStub)
<<<<<<< HEAD
    fetchMocker.resetMocks()
    fetchMocker.mockResponse(backendNotification({ status: 'SUBMITTED' }))
=======
    fetchMock.resetMocks()
    fetchMock.mockResponse(backendNotification({ status: 'SUBMITTED' }))
>>>>>>> upstream/main
  })

  it('Should send the authenticated actor as the body of the create request', async () => {
    await startJourney(
      journeyRequest(undefined, { knownJourneyIds: [] }),
      recordingH()
    )

<<<<<<< HEAD
    expect(await jsonOf(fetchMocker.requests()[0])).toEqual({
=======
    expect(await jsonOf(fetchMock.requests()[0])).toEqual({
>>>>>>> upstream/main
      notification: { fulfilments: [] },
      actor: authenticatedActor
    })
  })

  it.each([
    [
      'amend',
      (request, h) => amendJourney(request, h, backendJourneyId),
      `${notificationsUrl}/${backendJourneyId}/amend`
    ],
    [
      'cancel-amend',
      (request, h) => cancelAmendJourney(request, h, backendJourneyId),
      `${notificationsUrl}/${backendJourneyId}/cancel-amend`
    ],
    [
      'copy',
      (request, h) => copyJourney(request, h, backendJourneyId, 7),
      `${notificationsUrl}/${backendJourneyId}/copy?concurrencyToken=7`
    ],
    [
      'soft-delete',
      (request, h) => softDeleteJourney(request, h, backendJourneyId),
      `${notificationsUrl}/${backendJourneyId}/soft-delete`
    ]
  ])(
    'Should send the authenticated actor as the body of the %s request',
    async (_name, act, expectedUrl) => {
      await act(
        journeyRequest(backendJourneyId, {
          knownJourneyIds: [backendJourneyId]
        }),
        recordingH()
      )

<<<<<<< HEAD
      const lastRequest = fetchMocker.requests().at(-1)
=======
      const lastRequest = fetchMock.requests().at(-1)
>>>>>>> upstream/main
      expect(lastRequest.url).toBe(expectedUrl)
      expect(await jsonOf(lastRequest)).toEqual(authenticatedActor)
    }
  )
})

describe('#replaceJourneyFulfilment', () => {
  beforeEach(() => {
    configureRecords(SET_ID, recordsReal)
    configureSession(SET_ID, sessionStub)
<<<<<<< HEAD
    fetchMocker.resetMocks()
=======
    fetchMock.resetMocks()
>>>>>>> upstream/main
  })

  it('Should send the concurrencyToken the first save returned on a second save in the same request', async () => {
    const first = assembleFulfilments({ scalarField: VALUE_ONE })
    const second = assembleFulfilments({ scalarField: VALUE_TWO })
<<<<<<< HEAD
    fetchMocker.mockResponses(
=======
    fetchMock.mockResponses(
>>>>>>> upstream/main
      [backendNotification(), { status: 200 }],
      [
        backendNotification({
          fulfilments: encodeEvaluatorFulfilments(first),
          concurrencyToken: 5
        }),
        { status: 200 }
      ],
      [
        backendNotification({
          fulfilments: encodeEvaluatorFulfilments(second),
          concurrencyToken: 6
        }),
        { status: 200 }
      ]
    )
    const request = journeyRequest(backendJourneyId, {
      knownJourneyIds: [backendJourneyId]
    })
    request.payload = { concurrencyToken: '4' }

    await replaceJourneyFulfilment(request, backendJourneyId, first)
    await replaceJourneyFulfilment(request, backendJourneyId, second)

<<<<<<< HEAD
    const puts = fetchMocker.requests().filter(({ method }) => method === 'PUT')
=======
    const puts = fetchMock.requests().filter(({ method }) => method === 'PUT')
>>>>>>> upstream/main
    const tokensSent = await Promise.all(
      puts.map(async (put) => (await jsonOf(put)).notification.concurrencyToken)
    )
    expect(tokensSent).toEqual([4, 5])
  })
})

describe('#registerJourneyCookie', () => {
  const recordingServer = () => {
    const states = {}
    return { states, state: (name, options) => (states[name] = options) }
  }

  it('Should scope every journey cookie to the set’s registered mount', () => {
    configureSession(SET_ID, sessionStub)
    const server = recordingServer()

    registerJourneyCookie(server)

    expect(Object.keys(server.states).toSorted()).toEqual(
      [knownJourneysCookie(), flowOnlyAnswersCookie()].toSorted()
    )
    for (const [name, options] of Object.entries(server.states)) {
      expect(options.path, `${name} is not scoped to the set base`).toBe(
        SET_BASE
      )
    }
  })
})
