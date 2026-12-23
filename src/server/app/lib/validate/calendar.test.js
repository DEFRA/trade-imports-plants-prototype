import { describe, expect, it } from 'vitest'

import {
  EAST_OF_UTC,
  runInZone,
  WEST_OF_UTC
} from '../../../common/test-helpers/run-in-zone.js'
import { withServiceZoneWestOfUtc } from '../../../common/test-helpers/with-service-zone-west-of-utc.js'
import {
  addUtcDays,
  addUtcMonths,
  formatCalendarDate,
  formatDateText,
  formatMomentAsDay,
  formatMomentAsLongDay,
  isoDateFromDateParts,
  parseDateText,
  startOfDayInZone,
  startOfUtcDay
} from './calendar.js'

const utc = (year, month, day) => new Date(Date.UTC(year, month - 1, day))

const UK_ZONE = 'Europe/London'

const ARRIVAL_ISO_DATE = '2026-07-21'
const ARRIVAL_DAY = new Date('2026-07-21T00:00:00.000Z')
const ARRIVAL_DISPLAY = '21 Jul 2026'
const PADDED_ISO_DATE = '2026-03-05'
const SUBMITTED_MOMENT = new Date('2026-09-10T23:35:39.455Z')
const SUBMITTED_DISPLAY = '11 Sep 2026'

describe('#isoDateFromDateParts', () => {
  it('writes the parts as a date with no time and no offset', () => {
    expect(isoDateFromDateParts({ day: 21, month: 7, year: 2026 })).toBe(
      ARRIVAL_ISO_DATE
    )
  })

  it('zero-pads a single-digit day and month', () => {
    expect(isoDateFromDateParts({ day: 5, month: 3, year: 2026 })).toBe(
      PADDED_ISO_DATE
    )
  })

  it('reads string parts the same as number parts', () => {
    expect(isoDateFromDateParts({ day: '5', month: '3', year: '2026' })).toBe(
      PADDED_ISO_DATE
    )
  })

  it.each([
    ['no parts at all', undefined],
    ['an empty object', {}],
    ['a missing day', { month: 7, year: 2026 }],
    ['a missing month', { day: 21, year: 2026 }],
    ['a missing year', { day: 21, month: 7 }],
    ['blank parts', { day: '', month: '', year: '' }],
    ['whitespace-only parts', { day: ' ', month: ' ', year: ' ' }],
    ['one blank part', { day: '', month: 7, year: 2026 }]
  ])('returns undefined for %s', (_label, parts) => {
    expect(isoDateFromDateParts(parts)).toBeUndefined()
  })

  it.each([
    ['east', EAST_OF_UTC],
    ['west', WEST_OF_UTC]
  ])('writes the same date with the process zone %s of UTC', (_side, zone) => {
    runInZone(zone, () => {
      expect(isoDateFromDateParts({ day: 21, month: 7, year: 2026 })).toBe(
        ARRIVAL_ISO_DATE
      )
    })
  })
})

describe('#formatCalendarDate', () => {
  it('renders the day the user chose, read off its UTC components', () => {
    expect(formatCalendarDate(ARRIVAL_DAY)).toBe(ARRIVAL_DISPLAY)
  })

  it('keeps the three-letter month date-fns produces', () => {
    expect(formatCalendarDate(new Date('2026-09-29T00:00:00.000Z'))).toBe(
      '29 Sep 2026'
    )
  })

  it.each([
    ['east', EAST_OF_UTC],
    ['west', WEST_OF_UTC]
  ])('renders the same day with the process zone %s of UTC', (_side, zone) => {
    runInZone(zone, () => {
      expect(formatCalendarDate(ARRIVAL_DAY)).toBe(ARRIVAL_DISPLAY)
    })
  })

  it('renders the same day with the service zone west of UTC, where a moment moves back a day', () =>
    withServiceZoneWestOfUtc(
      () => import('./calendar.js'),
      (calendar) => {
        expect(calendar.formatMomentAsDay(ARRIVAL_DAY)).toBe('20 Jul 2026')
        expect(calendar.formatCalendarDate(ARRIVAL_DAY)).toBe(ARRIVAL_DISPLAY)
      }
    ))
})

describe('#formatMomentAsDay', () => {
  it('renders the UK day it happened, not the UTC one', () => {
    expect(formatMomentAsDay(SUBMITTED_MOMENT)).toBe(SUBMITTED_DISPLAY)
  })

  it('agrees with the UTC day outside British Summer Time', () => {
    expect(formatMomentAsDay(new Date('2026-01-10T23:35:00.000Z'))).toBe(
      '10 Jan 2026'
    )
  })

  it.each([
    ['east', EAST_OF_UTC],
    ['west', WEST_OF_UTC]
  ])(
    'renders the same UK day with the process zone %s of UTC',
    (_side, zone) => {
      runInZone(zone, () => {
        expect(formatMomentAsDay(SUBMITTED_MOMENT)).toBe(SUBMITTED_DISPLAY)
      })
    }
  )
})

describe('#startOfUtcDay', () => {
  it('strips the time from an instant', () => {
    expect(startOfUtcDay(new Date('2026-08-12T23:45:12.500Z'))).toEqual(
      utc(2026, 8, 12)
    )
  })
})

describe('#startOfDayInZone', () => {
  it('takes the London day, not the UTC one, in the hour they disagree', () => {
    expect(startOfDayInZone(new Date('2026-08-11T23:30:00Z'), UK_ZONE)).toEqual(
      utc(2026, 8, 12)
    )
  })

  it('agrees with the UTC day outside British Summer Time', () => {
    expect(startOfDayInZone(new Date('2026-01-11T23:30:00Z'), UK_ZONE)).toEqual(
      utc(2026, 1, 11)
    )
  })
})

describe('#addUtcDays', () => {
  it('moves forward across a month boundary', () => {
    expect(addUtcDays(utc(2026, 8, 30), 3)).toEqual(utc(2026, 9, 2))
  })

  it('moves backward when given a negative count', () => {
    expect(addUtcDays(utc(2026, 3, 2), -3)).toEqual(utc(2026, 2, 27))
  })

  it('crosses a leap day', () => {
    expect(addUtcDays(utc(2028, 2, 28), 1)).toEqual(utc(2028, 2, 29))
  })

  it('counts whole days back across the autumn clock change on UK time', () => {
    runInZone(UK_ZONE, () => {
      expect(addUtcDays(utc(2026, 10, 26), -7)).toEqual(utc(2026, 10, 19))
    })
  })

  it('counts whole days forward across the spring clock change on UK time', () => {
    runInZone(UK_ZONE, () => {
      expect(addUtcDays(utc(2027, 3, 26), 7)).toEqual(utc(2027, 4, 2))
    })
  })
})

describe('#addUtcMonths', () => {
  it('clamps to the last day of a shorter target month', () => {
    expect(addUtcMonths(utc(2026, 8, 31), 6)).toEqual(utc(2027, 2, 28))
  })

  it('clamps to 29 February in a leap year', () => {
    expect(addUtcMonths(utc(2027, 8, 31), 6)).toEqual(utc(2028, 2, 29))
  })

  it('moves backward across a year boundary', () => {
    expect(addUtcMonths(utc(2026, 2, 15), -3)).toEqual(utc(2025, 11, 15))
  })

  it('lands on the same day of the month across a clock change on UK time', () => {
    runInZone(UK_ZONE, () => {
      expect(addUtcMonths(utc(2026, 10, 26), 6)).toEqual(utc(2027, 4, 26))
    })
  })

  it('clamps to the last day of a shorter target month on UK time', () => {
    runInZone(UK_ZONE, () => {
      expect(addUtcMonths(utc(2026, 10, 31), 4)).toEqual(utc(2027, 2, 28))
    })
  })
})

describe('#parseDateText', () => {
  it.each([
    ['5/8/2026', utc(2026, 8, 5)],
    ['05/08/2026', utc(2026, 8, 5)],
    ['  5/8/2026  ', utc(2026, 8, 5)]
  ])('parses %s', (raw, expected) => {
    expect(parseDateText(raw)).toEqual(expected)
  })

  it.each([
    ['31/2/2026'],
    ['32/1/2026'],
    ['5/13/2026'],
    ['5-8-2026'],
    ['27/3/26'],
    ['5/8/26'],
    ['not a date'],
    [''],
    ['   '],
    [null],
    [undefined]
  ])('rejects %s', (raw) => {
    expect(parseDateText(raw)).toBeNull()
  })
})

describe('#formatDateText', () => {
  it('drops leading zeros, matching what the picker writes back', () => {
    expect(formatDateText(utc(2026, 8, 5))).toBe('5/8/2026')
  })

  it('keeps two-digit days and months intact', () => {
    expect(formatDateText(utc(2026, 12, 25))).toBe('25/12/2026')
  })

  it('round-trips with parseDateText', () => {
    expect(parseDateText(formatDateText(utc(2027, 2, 28)))).toEqual(
      utc(2027, 2, 28)
    )
  })
})

describe('#formatMomentAsLongDay', () => {
  it('writes the London day in full for an instant late in the UTC evening during summer time', () => {
    expect(formatMomentAsLongDay(new Date('2026-09-10T23:35:39.455Z'))).toBe(
      '11 September 2026'
    )
  })

  it('writes the same day in winter, when London is on UTC', () => {
    expect(formatMomentAsLongDay(new Date('2026-12-10T23:35:39.455Z'))).toBe(
      '10 December 2026'
    )
  })
})
