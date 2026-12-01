import { describe, expect, it } from 'vitest'

import { evaluateAnswers } from '../../../../../../../bridge/evaluation.js'
import { deleteSummaryRows } from './summary.js'

const JOURNEY = { journeyId: 'GBPLT-26-ABCDEF' }
const SEED_POTATOES = 'seed-potatoes'
const WARE_POTATOES = 'ware-potatoes'

const rowsFor = async (answers) =>
  deleteSummaryRows(JOURNEY, answers, evaluateAnswers(answers))

describe('#deleteSummaryRows', () => {
  it('Should give the four rows in order, labelled by the delete page copy, for a notification carrying lines, a quantity and an origin', async () => {
    const rows = await rowsFor({
      countryOfOrigin: 'FR',
      commodityLines: [
        {
          category: SEED_POTATOES,
          quantity: '250',
          potatoVariety: 'Maris Piper'
        }
      ]
    })

    expect(rows.map((row) => row.key.text)).toEqual([
      'Reference number',
      'Commodity',
      'Number',
      'Origin'
    ])
    expect(rows[0].value.text).toBe(JOURNEY.journeyId)
    expect(rows[1].value.text).toBe('Seed potatoes')
    expect(rows[2].value.text).toBe('250')
    expect(rows[3].value.text).toBe('France')
  })

  it('Should list each distinct category the lines carry, in line order', async () => {
    const rows = await rowsFor({
      countryOfOrigin: 'FR',
      commodityLines: [
        { category: SEED_POTATOES, quantity: '250' },
        { category: WARE_POTATOES, quantity: '80' },
        { category: SEED_POTATOES, quantity: '10' }
      ]
    })

    expect(rows[1].value.text).toBe('Seed potatoes, Ware potatoes')
  })

  it('Should sum the Number row across more than one line', async () => {
    const rows = await rowsFor({
      countryOfOrigin: 'FR',
      commodityLines: [
        { category: SEED_POTATOES, quantity: '250' },
        { category: WARE_POTATOES, quantity: '80' }
      ]
    })

    expect(rows[2].value.text).toBe('330')
  })

  it('Should show "Not applicable" in the Origin row with no country of origin, and in the Number row with no line carrying a quantity', async () => {
    const rows = await rowsFor({
      commodityLines: [{ category: SEED_POTATOES, quantity: '' }]
    })

    expect(rows[2].value.text).toBe('Not applicable')
    expect(rows[3].value.text).toBe('Not applicable')
  })
})
