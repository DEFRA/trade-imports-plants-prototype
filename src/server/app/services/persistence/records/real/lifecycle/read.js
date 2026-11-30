import { notificationsUrl } from '../config.js'
import { getFulfilment } from '../http/get-fulfilment.js'
import { send } from '../http/send.js'
import { marshal } from '../marshal/document.js'
import { marshalListItem } from '../marshal/list-item.js'
<<<<<<< HEAD
import { backendFetch } from '../../../../../../common/helpers/call-counts/backend-fetch.js'
=======
>>>>>>> upstream/main

export const load = async ({ journeyId } = {}) => {
  if (journeyId != null) {
    const fulfilment = await getFulfilment(journeyId)
    return fulfilment === undefined ? undefined : marshal(fulfilment)
  }
  return undefined
}

<<<<<<< HEAD
// Dashboard list source. Reads notification-shape display fields (commodity,
// origin, arrival date, party names) from /notifications; the fulfilments
// payload used by the engine during rehydrate is fetched separately
// per-notification via /notifications/{ref}/fulfilments in load() above.
=======
>>>>>>> upstream/main
export const list = async ({
  page = 1,
  sort = 'arrivalDate,desc',
  referenceNumber
} = {}) => {
<<<<<<< HEAD
  const referenceQuery = referenceNumber
    ? `&referenceNumber=${encodeURIComponent(referenceNumber)}`
    : ''
  const response = await backendFetch(
    `${notificationsUrl}?page=${page}&sort=${sort}${referenceQuery}`,
    {
      method: 'GET',
      headers: headers()
    }
=======
  const query = new URLSearchParams({
    page,
    sort,
    ...(referenceNumber ? { referenceNumber } : {})
  })
  const response = await send(
    'list-notifications',
    `${notificationsUrl}?${query}`,
    { method: 'GET' },
    { journeyId: referenceNumber }
>>>>>>> upstream/main
  )
  const result = await response.json()
  return {
    rows: result.content.map(marshalListItem),
    page: result.page,
    size: result.size,
    totalElements: result.totalElements,
    totalPages: result.totalPages
  }
}

export const has = async (journeyId) => {
  return (await getFulfilment(journeyId)) !== undefined
}
