import { notificationsUrl } from '../config.js'
import { send } from '../http/send.js'
import { marshal } from '../marshal/document.js'
import { backendFetch } from '../../../../../../common/helpers/call-counts/backend-fetch.js'

<<<<<<< HEAD
const postTransition = async (url, action, body) => {
  const response = await backendFetch(url, {
    method: 'POST',
    headers: headers(),
    body: body === undefined ? undefined : JSON.stringify(body)
  })
  if (!response.ok) {
    throw await failed(action, response)
  }
  return response
}

export const finalise = async (journeyId, actor) => {
  const response = await postTransition(
    `${notificationsUrl}/${journeyId}/submit`,
    'submit notification',
    actor
=======
const transition = async (operation, journeyId, path, actor) => {
  const response = await send(
    operation,
    `${notificationsUrl}/${journeyId}/${path}`,
    { method: 'POST', body: actor },
    { journeyId }
>>>>>>> upstream/main
  )
  return marshal(await response.json())
}

export const submit = (journeyId, actor) =>
  transition('submit-notification', journeyId, 'submit', actor)

export const amend = (journeyId, actor) =>
  transition('amend-notification', journeyId, 'amend', actor)

export const cancelAmend = (journeyId, actor) =>
  transition('cancel-amend-notification', journeyId, 'cancel-amend', actor)

export const softDelete = (journeyId, actor) =>
  transition('soft-delete-notification', journeyId, 'soft-delete', actor)
