import { afterEach, beforeEach } from 'vitest'

import { enterRequestIdsForTests } from '../src/server/common/helpers/request-context.js'

export const TEST_ORGANISATION_ID = '5900001'

beforeEach(() => {
  enterRequestIdsForTests({ organisationId: TEST_ORGANISATION_ID })
})

afterEach(() => {
  enterRequestIdsForTests()
})
