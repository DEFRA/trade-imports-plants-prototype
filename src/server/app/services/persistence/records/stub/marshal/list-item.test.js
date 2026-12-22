import { afterAll, beforeAll, describe, expect, test } from 'vitest'

import { installFixture } from '../../../../../../../../test/fixtures/index.js'
import { DRAFT, SUBMITTED } from '../../../../../engine/persistence/records.js'
import { configureObligationSet } from '../../../../../model/obligations/manifest.js'
import * as highRiskPlantsObligationSet from '../../../../../sets/high-risk-plants/obligations/index.js'
import { SET_ID } from '../../../../../sets/high-risk-plants/set.js'
import { encodeEvaluatorFulfilments } from '../../fulfilment-codec/index.js'
import { marshalListItem } from './list-item.js'

const PARTY_NAME = 'Northgate Trading AG'

const { arrivalDate, consignor } = highRiskPlantsObligationSet

const documentWith = (status, fulfilments = {}) => ({
  id: 'HRP-0001',
  status,
  createdAt: '2026-09-01T00:00:00.000Z',
  submittedAt: status === SUBMITTED ? '2026-09-02T00:00:00.000Z' : null,
  fulfilment: encodeEvaluatorFulfilments(fulfilments)
})

beforeAll(() => {
  configureObligationSet(SET_ID, highRiskPlantsObligationSet)
})

afterAll(() => installFixture())

describe('stub dashboard row names', () => {
  test.each([DRAFT, SUBMITTED])(
    'Should read the name from the copy on a %s row',
    (status) => {
      const document = documentWith(status, {
        [consignor.id]: { name: PARTY_NAME }
      })

      expect(marshalListItem(document).consignorName).toBe(PARTY_NAME)
    }
  )

  test('Should show no name for a party with no copy', () => {
    expect(marshalListItem(documentWith(DRAFT)).consignorName).toBeNull()
  })
})

describe('stub dashboard row arrival date', () => {
  test('Should carry the saved arrival date as YYYY-MM-DD', () => {
    const document = documentWith(DRAFT, {
      [arrivalDate.id]: { day: '3', month: '10', year: '2026' }
    })

    expect(marshalListItem(document).arrivalDate).toBe('2026-10-03')
  })

  test('Should carry null for an all-blank saved arrival date', () => {
    const document = documentWith(DRAFT, {
      [arrivalDate.id]: { day: '', month: '', year: '' }
    })

    expect(marshalListItem(document).arrivalDate).toBeNull()
  })

  test('Should carry null when no arrival date is saved', () => {
    expect(marshalListItem(documentWith(DRAFT)).arrivalDate).toBeNull()
  })
})
