import { SET_BASE, SET_ID } from '../../../../set.js'
import { describe, expect, it } from 'vitest'

import { pagePath } from '../../../../../../shared/paths.js'
import { CYA_SLUG } from '../../../../../../shared/kit.js'
import {
  configureRecords,
  DELETED,
  DRAFT,
  records
} from '../../../../../../engine/persistence/records.js'
import {
  expectOneLogged,
  fetchMock,
  journeyRequest,
  requestAsSessionHoldingNoJourney,
  resetMocksAndConfigAfterTests,
  stubH
} from '../../../../../../engine/test-support.js'
import { records as recordsStub } from '../../../../../../services/persistence/records/stub/index.js'
import { records as realRecords } from '../../../../../../services/persistence/records/real/index.js'
import { useStubbedHighRiskPlantsJourney } from '../../test-support.js'
import { DELETE_REFUSAL, routes } from './controller.js'

const get = routes.find((route) => route.method === 'GET').handler
const post = routes.find((route) => route.method === 'POST').handler

const view =
  'high-risk-plants/journeys/linear/features/delete-notification/template'

const DELETE_REFUSED_MESSAGE = 'Delete refused'

const NOT_APPLICABLE = 'Not applicable'

describe('delete notification routes', () => {
  useStubbedHighRiskPlantsJourney()

  resetMocksAndConfigAfterTests()

  it('Should render the summary rows, the sentence, the warning and the link back to the notification view, with no journey strip', async () => {
    const journey = await records.create()
    const viewHref = pagePath(journey.journeyId, CYA_SLUG)

    const response = await get(journeyRequest(journey.journeyId), stubH())

    expect(response.view).toBe(view)
    expect(response.context).toMatchObject({
      heading: 'Delete this notification?',
      deleteAction: pagePath(journey.journeyId, 'delete'),
      viewHref,
      journeyStrip: null
    })
    expect(response.context.backLink).toBe(viewHref)
    expect(response.context.copy.question).toBe(
      'Confirm that you want to delete this notification.'
    )
    expect(response.context.copy.warning).toBe('This action cannot be undone.')
    expect(response.context.copy.confirmButton).toBe('Yes, delete')
    expect(response.context.copy.noLink).toBe('No, cancel')
    expect(response.context.summaryRows).toEqual([
      {
        key: { text: 'Reference number' },
        value: { text: journey.journeyId }
      },
      { key: { text: 'Commodity' }, value: { text: NOT_APPLICABLE } },
      { key: { text: 'Number' }, value: { text: NOT_APPLICABLE } },
      { key: { text: 'Origin' }, value: { text: NOT_APPLICABLE } }
    ])
  })

  it('Should soft-delete and redirect to the dashboard success banner', async () => {
    const journey = await records.create()

    const response = await post(journeyRequest(journey.journeyId), stubH())

    expect(response).toEqual({ redirect: `${SET_BASE}?deleted=1` })
    expect((await records.load({ journeyId: journey.journeyId })).status).toBe(
      DELETED
    )
    expect(
      (await records.list({ journeyIds: [journey.journeyId] })).rows
    ).toEqual([])
  })

  it('Should handle an already-deleted journey without another transition, logging the refusal once from each handler', async () => {
    const journey = await records.create()
    await records.softDelete(journey.journeyId)
    const getRequest = journeyRequest(journey.journeyId)
    const postRequest = journeyRequest(journey.journeyId)

    expect(await get(getRequest, stubH())).toEqual({
      redirect: SET_BASE
    })
    expect(await post(postRequest, stubH())).toEqual({
      redirect: SET_BASE
    })
    expectOneLogged(getRequest.logger, {
      level: 'info',
      fields: {
        journeyId: journey.journeyId,
        status: DELETED,
        refusal: DELETE_REFUSAL.notDeletable
      },
      message: DELETE_REFUSED_MESSAGE
    })
    expectOneLogged(postRequest.logger, {
      level: 'info',
      fields: {
        journeyId: journey.journeyId,
        status: DELETED,
        refusal: DELETE_REFUSAL.notDeletable
      },
      message: DELETE_REFUSED_MESSAGE
    })
  })

  it('Should refuse to disclose or delete a journey the session does not hold, logging the refusal once from each handler', async () => {
    const journey = await records.create()
    const { getRequest, postRequest, getResponse, postResponse } =
      await requestAsSessionHoldingNoJourney(journey.journeyId, { get, post })

    expect(getResponse).toEqual({ redirect: SET_BASE })
    expect(postResponse).toEqual({ redirect: SET_BASE })
    expect((await records.load({ journeyId: journey.journeyId })).status).toBe(
      DRAFT
    )
    expectOneLogged(getRequest.logger, {
      level: 'info',
      fields: {
        journeyId: journey.journeyId,
        refusal: DELETE_REFUSAL.notInSession
      },
      message: DELETE_REFUSED_MESSAGE
    })
    expectOneLogged(postRequest.logger, {
      level: 'info',
      fields: {
        journeyId: journey.journeyId,
        refusal: DELETE_REFUSAL.notInSession
      },
      message: DELETE_REFUSED_MESSAGE
    })
  })

  it('Should re-render confirmation at 500 with the summary still shown after a backend failure', async () => {
    configureRecords(SET_ID, {
      ...recordsStub,
      softDelete: realRecords.softDelete
    })
    fetchMock.enableMocks()
    fetchMock.mockResponse(async () => ({ status: 503, body: '' }))
    const journey = await records.create()

    const response = await post(journeyRequest(journey.journeyId), stubH())

    expect(response.statusCode).toBe(500)
    expect(response.context.recoverableError).toBe(true)
    expect(response.view).toBe(view)
    expect(response.context.summaryRows).toHaveLength(4)
  })
})
