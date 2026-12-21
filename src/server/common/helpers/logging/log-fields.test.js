import { describe, expect, test } from 'vitest'

import { journeyEventFields, responseStatusFields } from './log-fields.js'

describe('#journeyEventFields', () => {
  test('Should put the journey id in event.reference and the reason in event.reason', () => {
    expect(
      journeyEventFields({ journeyId: 'journey-1', reason: 'not-found' })
    ).toEqual({ event: { reference: 'journey-1', reason: 'not-found' } })
  })

  test('Should write only event.reference for a journey id with no reason', () => {
    expect(journeyEventFields({ journeyId: 'journey-1' })).toEqual({
      event: { reference: 'journey-1' }
    })
  })

  test('Should write only event.reason for a reason with no journey id', () => {
    expect(journeyEventFields({ reason: 'not-found' })).toEqual({
      event: { reason: 'not-found' }
    })
  })

  test.each([[{}], [{ journeyId: null, reason: null }]])(
    'Should write no event for %o',
    (values) => {
      expect(journeyEventFields(values)).toEqual({})
    }
  )

  test('Should write no event when given nothing', () => {
    expect(journeyEventFields()).toEqual({})
  })
})

describe('#responseStatusFields', () => {
  test('Should put a status code in http.response.status_code', () => {
    expect(responseStatusFields(503)).toEqual({
      http: { response: { status_code: 503 } }
    })
  })

  test('Should put a response time beside the status code', () => {
    expect(responseStatusFields(200, 42)).toEqual({
      http: { response: { status_code: 200, response_time: 42 } }
    })
  })

  test.each([[null], ['503']])(
    'Should write nothing for %o, which is not a status code',
    (status) => {
      expect(responseStatusFields(status)).toEqual({})
    }
  )
})
