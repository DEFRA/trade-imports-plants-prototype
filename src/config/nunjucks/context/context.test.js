import {
  SET_BASE,
  SET_ID
} from '../../../server/app/sets/high-risk-plants/set.js'
import { vi } from 'vitest'
import {
  ecsLine,
  recordCdpCheckedLines
} from '../../../server/common/test-helpers/ecs-log-lines.js'
import { useInsFrontendBaseUrl } from '../../../server/common/test-helpers/use-ins-frontend-base-url.js'

import {
  callCountsOf,
  newCallCounts
} from '../../../server/common/helpers/call-counts/call-counts.js'

const mockReadFileSync = vi.fn()

vi.mock('node:fs', async () => {
  const nodeFs = await import('node:fs')

  return {
    ...nodeFs,
    readFileSync: () => mockReadFileSync()
  }
})

const registerSetMountAfterModuleReset = async () => {
  const { registerSetMount } =
    await import('../../../server/app/shared/set-context.js')
  registerSetMount(SET_ID, SET_BASE)
}

describe('context and cache', () => {
  beforeEach(async () => {
    mockReadFileSync.mockReset()
    vi.resetModules()
    await registerSetMountAfterModuleReset()
  })

  describe('#context', () => {
    const mockRequest = { path: SET_BASE }

    describe('When webpack manifest file read succeeds', () => {
      let contextImport
      let contextResult

      beforeAll(async () => {
        contextImport = await import('./context.js')
        await registerSetMountAfterModuleReset()
      })

      beforeEach(async () => {
        mockReadFileSync.mockReturnValue(`{
        "application.js": "javascripts/application.js",
        "stylesheets/application.scss": "stylesheets/application.css"
      }`)

        contextResult = await contextImport.context(mockRequest)
      })

      test('Should provide expected context', () => {
        expect(contextResult).toEqual({
          assetPath: '/public/assets',
          getAssetPath: expect.any(Function),
          serviceName: 'Plants',
          serviceUrl: '/',
          homeUrl: SET_BASE,
          authEnabled: true,
          staleActionRejected: false,
          activeNavigationItem: 'dashboard',
          addressBookUrl: 'https://address-book.invalid/address-book',
          userSession: { isAuthenticated: false }
        })
      })

      test('Should mark no navigation item outside the dashboard section', async () => {
        const result = await contextImport.context({ path: '/auth/sign-out' })

        expect(result.activeNavigationItem).toBeNull()
      })

      test('Should send the home link to the root from outside every set', async () => {
        const result = await contextImport.context({ path: '/auth/sign-out' })

        expect(result.homeUrl).toBe('/')
      })

      test('Should send the home link to the set whose mount the path falls under', async () => {
        const result = await contextImport.context({
          path: `${SET_BASE}/notifications/abc-123/origin`
        })

        expect(result.homeUrl).toBe(SET_BASE)
      })

      test('Should describe the signed-in user from their session', async () => {
        const cacheGet = vi
          .fn()
          .mockResolvedValue({ email: 'trader@example.com' })
        const result = await contextImport.context({
          path: SET_BASE,
          auth: {
            isAuthenticated: true,
            credentials: { sessionId: 'session-1' }
          },
          server: { app: { cache: { get: cacheGet } } }
        })

        expect(cacheGet).toHaveBeenCalledWith('session-1')
        expect(result.userSession).toEqual({
          isAuthenticated: true,
          displayName: 'trader@example.com',
          email: 'trader@example.com'
        })
      })

      test('Should count one session resolution when it looks up the signed-in user', async () => {
        const request = {
          path: SET_BASE,
          auth: {
            isAuthenticated: true,
            credentials: { sessionId: 'session-1' }
          },
          plugins: { 'call-counts': newCallCounts() },
          server: {
            app: {
              cache: { get: vi.fn().mockResolvedValue({ email: 'a@b.test' }) }
            }
          }
        }

        expect(callCountsOf(request).sessionResolutions).toBe(0)

        await contextImport.context(request)

        expect(callCountsOf(request).sessionResolutions).toBe(1)
      })

      test('Should count no session resolution for a sign-in callback with no session id', async () => {
        const request = {
          path: '/auth/sign-in-oidc',
          auth: {
            isAuthenticated: true,
            credentials: { profile: { sessionId: 'session-1' } }
          },
          plugins: { 'call-counts': newCallCounts() },
          server: { app: { cache: { get: vi.fn() } } }
        }

        await contextImport.context(request)

        expect(callCountsOf(request).sessionResolutions).toBe(0)
      })

      test('Should not look up a session for a sign-in callback that has no session id yet', async () => {
        const cacheGet = vi.fn()
        const result = await contextImport.context({
          path: '/auth/sign-in-oidc',
          auth: {
            isAuthenticated: true,
            credentials: { profile: { sessionId: 'session-1' } }
          },
          server: { app: { cache: { get: cacheGet } } }
        })

        expect(cacheGet).not.toHaveBeenCalled()
        expect(result.userSession).toEqual({ isAuthenticated: false })
      })

      describe('With valid asset path', () => {
        test('Should provide expected asset path', () => {
          expect(contextResult.getAssetPath('application.js')).toBe(
            '/public/javascripts/application.js'
          )
        })
      })

      describe('With invalid asset path', () => {
        test('Should provide expected asset', () => {
          expect(contextResult.getAssetPath('an-image.png')).toBe(
            '/public/an-image.png'
          )
        })
      })
    })

    describe('When webpack manifest file read fails', () => {
      const logged = recordCdpCheckedLines({ resetModules: 'beforeAll' })
      let contextImport

      beforeAll(async () => {
        contextImport = await import('./context.js')
      })

      beforeEach(async () => {
        mockReadFileSync.mockReturnValue(new Error('File not found'))

        await contextImport.context(mockRequest)
      })

      test('Should log Webpack manifest could not be read with tenant.message manifestPath', () => {
        expect(logged.lines()).toEqual([
          ecsLine({
            level: 'error',
            message: 'Webpack manifest could not be read',
            fields: {
              tenant: {
                message: expect.stringMatching(
                  /^manifestPath \/.+\/\.public\/assets-manifest\.json$/
                )
              },
              error: {
                type: 'SyntaxError',
                message: expect.any(String),
                stack_trace: expect.stringContaining('SyntaxError')
              }
            }
          })
        ])
      })
    })
  })

  describe('#context cache', () => {
    const mockRequest = { path: SET_BASE }
    let contextResult

    describe('Webpack manifest file cache', () => {
      let contextImport

      beforeAll(async () => {
        contextImport = await import('./context.js')
      })

      beforeEach(async () => {
        mockReadFileSync.mockReturnValue(`{
        "application.js": "javascripts/application.js",
        "stylesheets/application.scss": "stylesheets/application.css"
      }`)

        contextResult = await contextImport.context(mockRequest)
      })

      test('Should read file', () => {
        expect(mockReadFileSync).toHaveBeenCalled()
      })

      test('Should use cache', () => {
        expect(mockReadFileSync).not.toHaveBeenCalled()
      })

      test('Should provide expected context', () => {
        expect(contextResult).toEqual({
          assetPath: '/public/assets',
          getAssetPath: expect.any(Function),
          serviceName: 'Plants',
          serviceUrl: '/',
          homeUrl: SET_BASE,
          authEnabled: true,
          staleActionRejected: false,
          activeNavigationItem: 'dashboard',
          addressBookUrl: 'https://address-book.invalid/address-book',
          userSession: { isAuthenticated: false }
        })
      })
    })
  })
})

describe('#activeNavigationItem', () => {
  let activeNavigationItem

  beforeAll(async () => {
    await registerSetMountAfterModuleReset()
    ;({ activeNavigationItem } = await import('./context.js'))
  })

  test('Should mark the dashboard on the notifications list', () => {
    expect(activeNavigationItem(SET_BASE)).toBe('dashboard')
  })

  test('Should keep the dashboard marked inside a notification', () => {
    expect(
      activeNavigationItem(`${SET_BASE}/notifications/abc-123/origin`)
    ).toBe('dashboard')
  })

  test('Should mark nothing on a page outside the navigation', () => {
    expect(activeNavigationItem('/auth/sign-out')).toBeNull()
  })

  test('Should mark nothing on a path that merely starts with the section name', () => {
    expect(activeNavigationItem(`${SET_BASE}/notificationsomething`)).toBeNull()
  })

  test('Should mark nothing when there is no path', () => {
    expect(activeNavigationItem(undefined)).toBeNull()
  })
})

describe('When auth.enabled is set to false', () => {
  beforeEach(async () => {
    vi.resetModules()
    await registerSetMountAfterModuleReset()
    mockReadFileSync.mockReset()
  })
  test('returns authEnabled=false in context', async () => {
    vi.doMock('../../config.js', async (importOriginal) => {
      const mod = await importOriginal()
      const originalGet = mod.config.get.bind(mod.config)
      vi.spyOn(mod.config, 'get').mockImplementation((key) => {
        if (key === 'auth.enabled') return false
        return originalGet(key)
      })
      return mod
    })
    const contextImport = await import('./context.js')
    mockReadFileSync.mockReturnValue(`{
      "application.js": "javascripts/application.js",
      "stylesheets/application.scss": "stylesheets/application.css"
    }`)
    const mockRequest = { path: SET_BASE }
    const contextResult = await contextImport.context(mockRequest)
    expect(contextResult.authEnabled).toBe(false)
    expect(contextResult.userSession).toEqual({ isAuthenticated: false })
  })
})

describe('When the configured INS base URL has a trailing slash', () => {
  const setInsFrontendBaseUrl = useInsFrontendBaseUrl()
  let freshlyImportedConfig

  beforeEach(async () => {
    mockReadFileSync.mockReset()
    vi.resetModules()
    ;({ config: freshlyImportedConfig } = await import('../../config.js'))
  })

  test('Should strip a trailing slash from the configured INS base URL', async () => {
    setInsFrontendBaseUrl('http://ins.test/', freshlyImportedConfig)
    const contextImport = await import('./context.js')
    mockReadFileSync.mockReturnValue(`{
      "application.js": "javascripts/application.js",
      "stylesheets/application.scss": "stylesheets/application.css"
    }`)
    const mockRequest = { path: '/' }
    const contextResult = await contextImport.context(mockRequest)
    expect(contextResult.addressBookUrl).toBe('http://ins.test/address-book')
  })
})
