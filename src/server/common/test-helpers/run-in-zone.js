import { expect } from 'vitest'

export const WEST_OF_UTC = 'America/New_York'

export const EAST_OF_UTC = 'Pacific/Auckland'

const expectProcessZoneOffUtc = () => {
  expect(new Date('2026-07-21T00:00:00Z').getTimezoneOffset()).not.toBe(0)
}

/**
 * Runs `assertions` with the process timezone moved to `zone`, then puts `TZ`
 * back exactly as it was, deleting it when it was unset.
 * @param {string} zone - An IANA zone name, away from UTC.
 * @param {() => void} assertions
 * @throws when the process zone is on UTC once moved to `zone`.
 */
export const runInZone = (zone, assertions) => {
  const originalZone = process.env.TZ
  process.env.TZ = zone
  try {
    expectProcessZoneOffUtc()
    assertions()
  } finally {
    if (originalZone === undefined) {
      delete process.env.TZ
    } else {
      process.env.TZ = originalZone
    }
  }
}
