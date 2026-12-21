import { describe, expect, test } from 'vitest'

import { messageNaming } from './message-naming.js'

const REFUSED = 'Answer refused'

describe('#messageNaming', () => {
  test('Should name each value after the message as <name> <value>, in order', () => {
    expect(messageNaming(REFUSED, { partyId: 'consignor', lineIndex: 2 })).toBe(
      `${REFUSED} for partyId consignor, lineIndex 2`
    )
  })

  test('Should join a list with commas and write an object as JSON', () => {
    expect(
      messageNaming(REFUSED, {
        errorCodes: ['origin', 'port'],
        scan: { uploadId: 'u-1', status: 'rejected' }
      })
    ).toBe(
      `${REFUSED} for errorCodes origin,port, scan {"uploadId":"u-1","status":"rejected"}`
    )
  })

  test('Should write each item of a list on its own, so a list of objects is JSON', () => {
    expect(messageNaming(REFUSED, { errors: [{ code: 'origin' }] })).toBe(
      `${REFUSED} for errors {"code":"origin"}`
    )
  })

  test('Should leave out a value that is null, missing, empty text or an empty list', () => {
    expect(
      messageNaming(REFUSED, {
        partyId: null,
        addressId: {}.addressId,
        landing: '',
        errorCodes: [],
        key: 'line-1'
      })
    ).toBe(`${REFUSED} for key line-1`)
  })

  test('Should be the message alone when nothing is named', () => {
    expect(messageNaming(REFUSED, { partyId: null })).toBe(REFUSED)
    expect(messageNaming(REFUSED)).toBe(REFUSED)
  })
})
