import { statusCodes } from '../../../../../../common/constants/status-codes.js'
<<<<<<< HEAD
import { createLogger } from '../../../../../../common/helpers/logging/logger.js'
import { currentOrganisationId } from '../../../../../../common/helpers/organisation-id.js'
import { backendFetch } from '../../../../../../common/helpers/call-counts/backend-fetch.js'
import { notificationsUrl } from '../config.js'
import { failed } from './failed.js'
import { headers } from './headers.js'
=======
import { currentOrganisationId } from '../../../../../../common/helpers/organisation-id.js'
import { notificationsUrl } from '../config.js'
import { journeyReferenceFields } from '../journey-reference-fields.js'
import { refuseUnlessOk, requestBackend } from './send.js'
import { logger } from '../logger.js'
>>>>>>> upstream/main

export const logger = createLogger()

const REFUSED_STATUSES = [statusCodes.notFound, statusCodes.forbidden]

export const getFulfilment = async (journeyId) => {
<<<<<<< HEAD
  const response = await backendFetch(
    `${notificationsUrl}/${journeyId}/fulfilments`,
    {
      method: 'GET',
      headers: headers()
    }
  )
  if (REFUSED_STATUSES.includes(response.status)) {
    if (response.status === statusCodes.forbidden) {
      logger.warn(
        `Backend refused fulfilment read for notification ${journeyId}, organisation ${currentOrganisationId()}`
      )
    }
=======
  const operation = 'get-fulfilment'
  const response = await requestBackend(
    operation,
    `${notificationsUrl}/${journeyId}/fulfilments`,
    { method: 'GET' }
  )
  if (response.status === statusCodes.notFound) {
>>>>>>> upstream/main
    return undefined
  }
  if (response.status === statusCodes.forbidden) {
    logger.warn(
      journeyReferenceFields(journeyId),
      `Backend refused fulfilment read for organisation ${currentOrganisationId()}: ${response.status}`
    )
    return undefined
  }
  return (await refuseUnlessOk(operation, response, { journeyId })).json()
}
