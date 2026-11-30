import { notificationsUrl } from '../config.js'
import { send } from '../http/send.js'
import { marshal } from '../marshal/document.js'
import { backendFetch } from '../../../../../../common/helpers/call-counts/backend-fetch.js'

export const create = async (actor) => {
<<<<<<< HEAD
  const notificationResponse = await backendFetch(notificationsUrl, {
=======
  const response = await send('create-notification', notificationsUrl, {
>>>>>>> upstream/main
    method: 'POST',
    body: {
      notification: { fulfilments: [] },
      ...(actor ? { actor } : {})
    }
  })
  return marshal(await response.json())
}

export const copy = async (journeyId, concurrencyToken, actor) => {
<<<<<<< HEAD
  const url = `${notificationsUrl}/${journeyId}/copy?concurrencyToken=${encodeURIComponent(concurrencyToken)}`
  const response = await backendFetch(url, {
    method: 'POST',
    headers: headers(),
    body: actor ? JSON.stringify(actor) : undefined
  })
  if (!response.ok) {
    throw await failed('copy notification', response)
  }
=======
  const query = new URLSearchParams({ concurrencyToken })
  const response = await send(
    'copy-notification',
    `${notificationsUrl}/${journeyId}/copy?${query}`,
    { method: 'POST', body: actor },
    { journeyId }
  )
>>>>>>> upstream/main
  return marshal(await response.json())
}
