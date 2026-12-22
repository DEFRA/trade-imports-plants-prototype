import { getTraceId } from '@defra/hapi-tracing'

import { ORGANISATION_ID_HEADER } from '../../../../../../common/helpers/organisation-id.js'
import { currentOrganisationId } from '../../../../../../common/helpers/request-context.js'
import { tracingHeader } from '../config.js'

export { ORGANISATION_ID_HEADER }

export const headers = () => {
  const organisationId = currentOrganisationId()
  if (!organisationId) {
    throw new Error(
      'Cannot reach the notifications backend without an organisation from the signed-in session'
    )
  }
  return {
    'Content-Type': 'application/json',
    [tracingHeader]: getTraceId() ?? '',
    [ORGANISATION_ID_HEADER]: organisationId
  }
}
