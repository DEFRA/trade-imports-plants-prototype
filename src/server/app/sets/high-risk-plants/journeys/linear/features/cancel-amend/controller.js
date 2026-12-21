import {
  dashboardPath,
  pagePath,
  pageRoutePath
} from '../../../../../../shared/paths.js'
import { TEMPLATES } from '../../config.js'
import * as state from '../../../../../../engine/index.js'
import {
  cancelAmendJourney,
  isKnownJourney
} from '../../../../../../engine/journey.js'
import { HTTP_STATUS_INTERNAL_SERVER_ERROR } from '../../../../../../lib/http-status.js'
import * as kit from '../../../../../../shared/kit.js'
import { copyFor } from '../../../../../../shared/copy.js'
import { copy as en } from './copy/copy.en.js'
import { copy as cy } from './copy/copy.cy.js'
import { reviewHref } from '../check-answers/review-href.js'
import { cancelAmendPage } from './page.js'

const { CANCEL_AMEND_SLUG } = kit

const view = `${TEMPLATES}/features/cancel-amend/template`
const copy = copyFor({ en, cy })

export const CANCEL_AMEND_REFUSAL = Object.freeze({
  notInAmend: 'not-in-amend',
  notInSession: 'not-in-session'
})

const cancelPath = (journeyId) => pagePath(journeyId, CANCEL_AMEND_SLUG)

const journeyBelongsToSession = (request) =>
  isKnownJourney(request, request.params.journeyId)

const render = (h, journey, { recoverableError = false } = {}) =>
  h.view(view, {
    ...kit.base(copy.title, {
      journey,
      recoverableError,
      showJourneyStrip: false
    }),
    heading: copy.title,
    copy,
    cancelAction: cancelPath(journey.journeyId),
    goBackHref: reviewHref(journey.journeyId)
  })

const refuseCancelAmend = (request, h, refusal) => {
  kit.logRefusal(request, { ...refusal, message: 'Cancel amend refused' })
  return h.redirect(dashboardPath())
}

const get = async (request, h) => {
  if (!(await journeyBelongsToSession(request))) {
    return refuseCancelAmend(request, h, {
      journeyId: request.params.journeyId,
      reason: CANCEL_AMEND_REFUSAL.notInSession
    })
  }
  const { journey } = await state.get(request, h)
  return journey.status === state.AMEND
    ? render(h, journey)
    : refuseCancelAmend(request, h, {
        journeyId: journey.journeyId,
        status: journey.status,
        reason: CANCEL_AMEND_REFUSAL.notInAmend
      })
}

const post = async (request, h) => {
  if (!(await journeyBelongsToSession(request))) {
    return refuseCancelAmend(request, h, {
      journeyId: request.params.journeyId,
      reason: CANCEL_AMEND_REFUSAL.notInSession
    })
  }
  const { journey } = await state.get(request, h)
  if (journey.status !== state.AMEND) {
    return refuseCancelAmend(request, h, {
      journeyId: journey.journeyId,
      status: journey.status,
      reason: CANCEL_AMEND_REFUSAL.notInAmend
    })
  }

  const { failure, value: restored } = await kit.recoverableSave(
    request,
    () => cancelAmendJourney(request, h, request.params.journeyId),
    () =>
      render(h, journey, { recoverableError: true }).code(
        HTTP_STATUS_INTERNAL_SERVER_ERROR
      )
  )
  if (failure) {
    return failure
  }

  return restored
    ? h.redirect(`${reviewHref(restored.journeyId)}?cancelled=1`)
    : h.redirect(dashboardPath())
}

export const routes = [
  {
    method: 'GET',
    path: pageRoutePath(CANCEL_AMEND_SLUG),
    options: kit.pageRouteOptions(cancelAmendPage),
    handler: get
  },
  {
    method: 'POST',
    path: pageRoutePath(CANCEL_AMEND_SLUG),
    options: kit.pageRouteOptions(cancelAmendPage),
    handler: post
  }
]
