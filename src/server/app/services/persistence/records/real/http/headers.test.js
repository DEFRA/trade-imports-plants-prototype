import { afterEach, describe, expect, it, vi } from 'vitest'

import { ORGANISATION_ID_HEADER } from '../../../../../../common/helpers/organisation-id.js'
import { withRequestIds } from '../../../../../../common/helpers/request-context.js'
import { headers } from './headers.js'

describe('notification backend headers', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('Should send the bound organisation id', () => {
    withRequestIds({ organisationId: '5900042' }, () => {
      expect(headers()[ORGANISATION_ID_HEADER]).toBe('5900042')
    })
  })

  it('Should refuse to call the backend without a session organisation', () => {
    withRequestIds({}, () => {
      expect(() => headers()).toThrow(
        /Cannot reach the notifications backend without an organisation from the signed-in session/
      )
    })
  })

  it('Should refuse without a session organisation outside test', () => {
    vi.stubEnv('NODE_ENV', 'production')

    withRequestIds({}, () => {
      expect(() => headers()).toThrow(
        /Cannot reach the notifications backend without an organisation from the signed-in session/
      )
    })
  })
})
