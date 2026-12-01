import { DRAFT, SUBMITTED } from '../../../../../../../engine/index.js'
import { pagePath } from '../../../../../../../shared/paths.js'
import { journeyStrip, sharedCopy } from '../../../../../../../shared/kit.js'
import { copyFor } from '../../../../../../../shared/copy.js'
import { notificationActionSlugs } from '../../../flow/notification-action-slugs.js'
import { notificationDayText } from '../../review/notification-day-text.js'
import { copy as en } from '../copy/copy.en.js'
import { copy as cy } from '../copy/copy.cy.js'

const copy = copyFor({ en, cy })

const deleteButtonFor = (journey) => ({
  text: copy.delete,
  href: pagePath(journey.journeyId, notificationActionSlugs.delete),
  classes: 'govuk-button--warning'
})

const dateLine = (journey) => {
  if (journey.status === SUBMITTED) {
    const submittedDay = notificationDayText(journey.submittedAt)
    return submittedDay ? copy.viewHeader.dateSubmitted(submittedDay) : null
  }
  const createdDay = notificationDayText(journey.createdAt)
  return createdDay ? copy.viewHeader.dateCreated(createdDay) : null
}

const amendAction = (journey) =>
  journey.status === SUBMITTED
    ? {
        text: copy.viewHeader.amend,
        href: pagePath(journey.journeyId, notificationActionSlugs.amend)
      }
    : null

const copyAction = (journey, { besideAmend }) => ({
  text: sharedCopy.notificationActions.copy.text,
  postAction: pagePath(journey.journeyId, notificationActionSlugs.copy),
  classes: besideAmend ? 'govuk-button--secondary' : ''
})

const importReferences = ({ journeyId }) => {
  const customsDocumentCode = 'C085'
  return {
    heading: copy.importReferences.heading,
    warning: {
      text: copy.importReferences.warning,
      iconFallbackText: copy.importReferences.warningIcon
    },
    rows: [
      {
        key: { text: copy.importReferences.notificationReference },
        value: { text: journeyId }
      },
      {
        key: { text: copy.importReferences.customsDocumentCode },
        value: { text: customsDocumentCode }
      }
    ]
  }
}

export const viewHeader = (journey) => {
  if (journey.status !== DRAFT && journey.status !== SUBMITTED) {
    return null
  }
  const amend = amendAction(journey)
  return {
    reference: journey.journeyId,
    status: journeyStrip(journey).status,
    dateLine: dateLine(journey),
    actions: {
      amend,
      copy: copyAction(journey, { besideAmend: amend !== null }),
      delete: deleteButtonFor(journey)
    },
    importReferences: importReferences(journey)
  }
}
