import { describe, expect, it } from 'vitest'

import { distinctCategoriesOf, totalQuantity } from './lines.js'

const SEED_POTATOES = 'seed-potatoes'
const WARE_POTATOES = 'ware-potatoes'

const lineOf = (category, quantity) => ({ entry: { category, quantity } })

describe('#totalQuantity', () => {
  it('Should sum the quantities of every line carrying an answered quantity', () => {
    expect(
      totalQuantity([lineOf(SEED_POTATOES, '250'), lineOf(WARE_POTATOES, '80')])
    ).toBe(330)
  })

  it('Should give nothing when no line carries an answered quantity', () => {
    expect(
      totalQuantity([lineOf(SEED_POTATOES, ''), lineOf(WARE_POTATOES, null)])
    ).toBeUndefined()
  })

  it('Should read an answered quantity that is not a number as no contribution', () => {
    expect(
      totalQuantity([
        lineOf(SEED_POTATOES, '250'),
        lineOf(WARE_POTATOES, 'lots')
      ])
    ).toBe(250)
  })
})

describe('#distinctCategoriesOf', () => {
  it('Should give the lines distinct categories, in line order', () => {
    expect(
      distinctCategoriesOf([
        lineOf(SEED_POTATOES, '250'),
        lineOf(WARE_POTATOES, '80'),
        lineOf(SEED_POTATOES, '10')
      ])
    ).toEqual([SEED_POTATOES, WARE_POTATOES])
  })

  it('Should give an empty list for no lines', () => {
    expect(distinctCategoriesOf([])).toEqual([])
  })
})
