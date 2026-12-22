import { fileURLToPath } from 'node:url'
import { vi } from 'vitest'

import { WEST_OF_UTC } from './run-in-zone.js'

const SERVICE_TIME_ZONE_MODULE = fileURLToPath(
  new URL('../../app/lib/validate/service-time-zone.js', import.meta.url)
)

/**
 * Runs `assertions` against a fresh import of the module under test, with
 * `SERVICE_TIME_ZONE` swapped to {@link WEST_OF_UTC}, then restores the real
 * service zone and resets the module registry.
 * @template Module
 * @param {() => Promise<Module>} importModuleUnderTest - Imports the module
 * from the caller's file, so its path resolves there.
 * @param {(module: Module) => void | Promise<void>} assertions
 * @returns {Promise<void>}
 */
export const withServiceZoneWestOfUtc = async (
  importModuleUnderTest,
  assertions
) => {
  vi.resetModules()
  vi.doMock(SERVICE_TIME_ZONE_MODULE, () => ({
    SERVICE_TIME_ZONE: WEST_OF_UTC
  }))
  try {
    await assertions(await importModuleUnderTest())
  } finally {
    vi.doUnmock(SERVICE_TIME_ZONE_MODULE)
    vi.resetModules()
  }
}
