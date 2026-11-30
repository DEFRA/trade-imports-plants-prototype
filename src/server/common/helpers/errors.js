import { statusCodes } from '../constants/status-codes.js'
import { chromeFor, sharedCopy } from '../../app/shared/kit.js'
import { errFieldUnlessLogged } from './logging/logged-error.js'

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
    request.logger.error(
<<<<<<< HEAD
      { err: response, statusCode, journeyId: request.params?.journeyId },
=======
      {
        ...errFieldUnlessLogged(response),
        statusCode,
        journeyId: request.params?.journeyId
      },
>>>>>>> upstream/main
      'Request failed'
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
