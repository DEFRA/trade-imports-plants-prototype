import { SET_ID } from '../../../../set.js'
import { describe, expect, it } from 'vitest'

import { dashboardPath, pagePath } from '../../../../../../shared/paths.js'
import { CYA_SLUG } from '../../../../../../shared/kit.js'
import { useStubbedHighRiskPlantsJourney } from '../../test-support.js'
import {
  AMEND,
  configureRecords,
  DELETED,
  DRAFT,
  records,
  SUBMITTED
} from '../../../../../../engine/persistence/records.js'
import { store } from '../../../../../../engine/store.js'
import {
  authenticatedCredentials,
  journeyLineLogged,
  expectOneLogged,
  expectOneSaveFallbackLogged,
  journeyRequest,
  loggedBackendRefusal,
  stubH
} from '../../../../../../engine/test-support.js'
import { records as recordsStub } from '../../../../../../services/persistence/records/stub/index.js'
import { BackendRequestError } from '../../../../../../services/persistence/records/errors.js'
import { markErrorLogged } from '../../../../../../../common/helpers/logging/logged-error.js'
import { routes } from './controller.js'

const get = routes.find((route) => route.method === 'GET').handler
const post = routes.find((route) => route.method === 'POST').handler

const submittedJourney = async () => {
  const journey = await store.create()
  await records.submit(journey.journeyId)
  return journey.journeyId
}

describe('amend routes', () => {
  useStubbedHighRiskPlantsJourney()

  it('Should render the question as title and heading, with the go-back and Back links targeting the notification view, and leave the notification Submitted', async () => {
    const journeyId = await submittedJourney()

    const response = await get(journeyRequest(journeyId), stubH())

    expect(response.view).toBe(
      'high-risk-plants/journeys/linear/features/amend/template'
    )
    expect(response.context).toMatchObject({
      pageTitle: 'Amend notification',
      heading: 'Amend notification',
      backLink: pagePath(journeyId, CYA_SLUG),
      confirmAction: pagePath(journeyId, 'amend'),
      goBackHref: pagePath(journeyId, CYA_SLUG)
    })
    expect(response.context.copy.question).toBe(
      'Are you sure you want to change this notification?'
    )
    expect((await records.load({ journeyId })).status).toBe(SUBMITTED)
  })

  it('Should start the amendment and redirect to the notification review carrying the dashboard trail', async () => {
    const journeyId = await submittedJourney()

    const response = await post(journeyRequest(journeyId), stubH())

    expect(response).toEqual({
      redirect: `${pagePath(journeyId, CYA_SLUG)}?from=dashboard`
    })
    expect((await records.load({ journeyId })).status).toBe(AMEND)
  })

  it('Should log the amendment started exactly once, with the journey id and the organisation id', async () => {
    const journeyId = await submittedJourney()
    const request = journeyRequest(journeyId)

    await post(request, stubH())

    expectOneLogged(
      request.logger,
      journeyLineLogged({
        level: 'info',
        message: 'Amendment started',
        journeyId,
        organisationId: authenticatedCredentials.organisationId
      })
    )
  })

  it('Should change nothing and open the notification list for a reference no record exists for', async () => {
    const unknown = 'REFERENCE-UNKNOWN'

    expect(await get(journeyRequest(unknown), stubH())).toEqual({
      redirect: dashboardPath()
    })
    expect(await post(journeyRequest(unknown), stubH())).toEqual({
      redirect: dashboardPath()
    })
  })

  it('Should change nothing and open the notification list for a deleted notification', async () => {
    const journey = await store.create()
    await records.softDelete(journey.journeyId)

    expect(await get(journeyRequest(journey.journeyId), stubH())).toEqual({
      redirect: dashboardPath()
    })
    expect(await post(journeyRequest(journey.journeyId), stubH())).toEqual({
      redirect: dashboardPath()
    })
    expect((await records.load({ journeyId: journey.journeyId })).status).toBe(
      DELETED
    )
  })

  it('Should change nothing and open the notification list for a draft', async () => {
    const journey = await store.create()

    expect(await get(journeyRequest(journey.journeyId), stubH())).toEqual({
      redirect: dashboardPath()
    })
    expect(await post(journeyRequest(journey.journeyId), stubH())).toEqual({
      redirect: dashboardPath()
    })
    expect((await records.load({ journeyId: journey.journeyId })).status).toBe(
      DRAFT
    )
  })

  it('Should change nothing and open the notification list for a notification already being amended', async () => {
    const journeyId = await submittedJourney()
    await records.amend(journeyId)

    expect(await get(journeyRequest(journeyId), stubH())).toEqual({
      redirect: dashboardPath()
    })
    expect(await post(journeyRequest(journeyId), stubH())).toEqual({
      redirect: dashboardPath()
    })
    expect((await records.load({ journeyId })).status).toBe(AMEND)
  })

  const postAmendWithFailure = async (failure) => {
    configureRecords(SET_ID, {
      ...recordsStub,
      amend: async () => {
        throw failure
      }
    })
    const journeyId = await submittedJourney()
    const request = journeyRequest(journeyId)

    const response = await post(request, stubH())
    return { response, request, journeyId }
  }

  it('Should re-render the confirmation at 500 with the recoverable-save banner when the backend refuses the write for a notification that stopped being amendable between the eligibility check and the write', async () => {
    const failure = markErrorLogged(
      new BackendRequestError('amend', { status: 409, statusText: 'Conflict' })
    )
    const { response } = await postAmendWithFailure(failure)

    expect(response.statusCode).toBe(500)
    expect(response.context.recoverableError).toBe(true)
  })

  it('Should re-render the confirmation at 500 with the recoverable-save banner after a backend failure', async () => {
    const { response, request, journeyId } = await postAmendWithFailure(
      loggedBackendRefusal('amend')
    )

    expect(response.statusCode).toBe(500)
    expect(response.context.recoverableError).toBe(true)
    expect(response.view).toBe(
      'high-risk-plants/journeys/linear/features/amend/template'
    )
    expectOneSaveFallbackLogged(request.logger, { journeyId })
  })
})
