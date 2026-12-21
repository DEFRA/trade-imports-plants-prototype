import { vi } from 'vitest'
import { getOidcConfigWithRetry } from './get-oidc-config-with-retry.js'
import {
  defraIdDiscoveryCall,
  defraIdDiscoveryDocument,
  defraIdDiscoveryUrl,
  useDefraIdNetwork
} from '../server/common/test-helpers/defra-id-network.js'
import { recordEmfDocuments } from '../server/common/test-helpers/emf-documents.js'
import {
  ECS_PLATFORM_FIELDS,
  recordingLogger
} from '../server/common/test-helpers/ecs-log-lines.js'

const timedOut = () =>
  Object.assign(new Error('connect ETIMEDOUT 127.0.0.1:3007'), {
    code: 'ETIMEDOUT'
  })

describe('getOidcConfigWithRetry', () => {
  const failedDiscoveryCall = { ...defraIdDiscoveryCall, failure: 1 }
  const successfulDiscoveryCall = { ...defraIdDiscoveryCall, failure: 0 }

  const {
    failEveryDiscoveryAttempt,
    interceptDiscovery,
    serveDiscovery,
    stepThroughDiscoveryRetries
  } = useDefraIdNetwork()
  const emf = recordEmfDocuments()
  let logger

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] })
    logger = recordingLogger()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  test('returns the discovery document without retrying when the first call succeeds', async () => {
    serveDiscovery()

    await expect(getOidcConfigWithRetry(logger)).resolves.toEqual(
      defraIdDiscoveryDocument
    )

    expect(logger.entries).toEqual([])
    await vi.waitFor(() =>
      expect(emf.externalCalls()).toEqual([successfulDiscoveryCall])
    )
  })

  test('retries 1s after a timeout, returns the document once the provider answers, and records a failed then a successful defra-id openid-configuration call', async () => {
    interceptDiscovery().replyWithError(timedOut())
    serveDiscovery()

    const result = getOidcConfigWithRetry(logger)
    await stepThroughDiscoveryRetries([1000])

    await expect(result).resolves.toEqual(defraIdDiscoveryDocument)
    expect(logger.entries).toEqual([
      {
        ...ECS_PLATFORM_FIELDS,
        'log.level': 'warn',
        message: 'OIDC discovery failed on attempt 1, retrying',
        url: { full: defraIdDiscoveryUrl },
        error: {
          type: 'Error',
          message: 'Client request error: connect ETIMEDOUT 127.0.0.1:3007',
          code: 'ETIMEDOUT',
          stack_trace: expect.stringMatching(/^Error: connect ETIMEDOUT/)
        }
      }
    ])
    await vi.waitFor(() =>
      expect(emf.externalCalls()).toEqual([
        failedDiscoveryCall,
        successfulDiscoveryCall
      ])
    )
  })

  test('gives up only after the full 1s, 2s and 4s backoff, throws an error naming the discovery URL, and records four failed defra-id openid-configuration calls', async () => {
    failEveryDiscoveryAttempt(timedOut)

    const result = getOidcConfigWithRetry(logger).catch((error) => error)
    await stepThroughDiscoveryRetries([1000, 2000, 4000])
    const error = await result

    expect(error.message).toBe(
      `OIDC discovery at ${defraIdDiscoveryUrl} failed after 4 attempts`
    )
    expect(error.cause.code).toBe('ETIMEDOUT')
    expect(logger.entries.map(({ message }) => message)).toEqual([
      'OIDC discovery failed on attempt 1, retrying',
      'OIDC discovery failed on attempt 2, retrying',
      'OIDC discovery failed on attempt 3, retrying'
    ])
    await vi.waitFor(() =>
      expect(emf.externalCalls()).toEqual(Array(4).fill(failedDiscoveryCall))
    )
  })
})
