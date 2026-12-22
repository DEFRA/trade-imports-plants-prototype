import { statusCodes } from '../constants/status-codes.js'
import { chromeFor, sharedCopy } from '../../app/shared/kit.js'
import { journeyLogArguments } from './logging/journey-log-arguments.js'
import { responseStatusFields } from './logging/log-fields.js'

const ERROR_PAGE_COPY_KEY = {
  [statusCodes.notFound]: 'notFound',
  [statusCodes.forbidden]: 'forbidden',
  [statusCodes.unauthorized]: 'unauthorized',
  [statusCodes.badRequest]: 'badRequest'
}

const errorMessageFor = (statusCode) =>
  sharedCopy.errorPage[ERROR_PAGE_COPY_KEY[statusCode] ?? 'unexpected']

export function catchAll(request, h) {
  const { response } = request

  if (!('isBoom' in response)) {
    return h.continue
  }

  const statusCode = response.output.statusCode
  const errorMessage = errorMessageFor(statusCode)

  if (statusCode >= statusCodes.internalServerError) {
    const [fields, message] = journeyLogArguments(
      {
        journeyId: request.params?.journeyId,
        err: response,
        dataset: response.data?.dataset
      },
      'Request failed'
    )
    request.logger.error(
      { ...fields, ...responseStatusFields(statusCode) },
      message
    )
  }

  return h
    .view('shared/error', {
      ...chromeFor(errorMessage, request.path),
      heading: statusCode,
      message: errorMessage
    })
    .code(statusCode)
}
