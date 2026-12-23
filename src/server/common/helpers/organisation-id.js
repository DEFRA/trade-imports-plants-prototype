export const ORGANISATION_ID_HEADER = 'Trade-Imports-Organisation-Id'

/** Verified organisation id on the session credential object (not the request). */
export const sessionOrganisationId = (credentials) => {
  if (!credentials) {
    return undefined
  }
  return credentials.organisationId ?? credentials.currentRelationshipId
}

/** Organisation the signed-in user acts for, from the verified session; undefined when unauthenticated. */
export const organisationIdOf = (request) =>
  sessionOrganisationId(request?.auth?.credentials)
