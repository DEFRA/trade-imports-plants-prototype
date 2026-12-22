import { beforeAll, describe, expect, it } from 'vitest'

import { configureObligationSet } from '../app/model/obligations/manifest.js'
import { records as stubRecords } from '../app/services/persistence/records/stub/index.js'
import * as realJourneyObligations from '../app/sets/high-risk-plants/obligations/index.js'
import { withSetContext } from '../app/shared/set-context.js'
import {
  ecsError,
  ecsLine,
  recordCdpCheckedLines
} from '../common/test-helpers/ecs-log-lines.js'
import {
  commodityTypeName,
  fillFromAnswers,
  withDerivedColumns
} from './derived-columns.js'

const REAL_JOURNEY = 'high-risk-plants'
const COMMODITY_TYPE = '9f2c4b71-3e58-4a6d-9c02-71d8f5a3e6b4'
const ARRIVAL_DATE = '63e22d64-b9a0-40b4-aec6-0f5f48bdd556'
const UNREADABLE_MESSAGE =
  'Dashboard commodity left empty: the notification could not be read'

describe('derived dashboard columns', () => {
  const ecsLog = recordCdpCheckedLines()

  beforeAll(() => {
    configureObligationSet(REAL_JOURNEY, realJourneyObligations)
  })

  it('Should name a commodity type in sentence case', () => {
    expect(commodityTypeName('wood-and-cut-trees')).toBe('Wood and cut trees')
    expect(commodityTypeName('')).toBeNull()
    expect(commodityTypeName(undefined)).toBeNull()
  })

  it('Should fill a missing commodity and never change one the row has', () => {
    const answers = { commodityType: 'potatoes' }

    expect(
      fillFromAnswers({ journeyId: 'a', commodity: null }, answers)
    ).toEqual({ journeyId: 'a', commodity: { name: 'Potatoes' } })
    expect(
      fillFromAnswers({ journeyId: 'b', commodity: { name: 'Rosa' } }, answers)
    ).toEqual({ journeyId: 'b', commodity: { name: 'Rosa' } })
  })

  it('Should list the saved arrival and fill the commodity, through the real journey’s obligations', async () => {
    const row = await withSetContext(REAL_JOURNEY, async () => {
      const { journeyId } = await stubRecords.create()
      await stubRecords.replaceFulfilment(journeyId, {
        [COMMODITY_TYPE]: 'potatoes',
        [ARRIVAL_DATE]: { day: 3, month: 10, year: 2026 }
      })
      const listed = await stubRecords.list({ journeyIds: [journeyId] })
      const [filled] = await withDerivedColumns(stubRecords, listed.rows)
      return { listed: listed.rows[0], filled }
    })

    expect(row.listed).toMatchObject({
      commodity: null,
      arrivalDate: '2026-10-03'
    })
    expect(row.filled).toMatchObject({
      commodity: { name: 'Potatoes' },
      arrivalDate: '2026-10-03'
    })
  })

  it('Should leave the commodity empty and log a warning when the notification cannot be read', async () => {
    const unreadable = new Error('Notification store unavailable')
    const records = {
      load: async () => {
        throw unreadable
      }
    }

    const rows = await withDerivedColumns(records, [
      { journeyId: 'j-1', commodity: null }
    ])

    expect(rows).toEqual([{ journeyId: 'j-1', commodity: null }])
    expect(ecsLog.linesWithMessage(UNREADABLE_MESSAGE)).toEqual([
      ecsLine({
        level: 'warn',
        message: UNREADABLE_MESSAGE,
        fields: {
          error: ecsError(unreadable),
          event: { reference: 'j-1' }
        }
      })
    ])
  })
})
