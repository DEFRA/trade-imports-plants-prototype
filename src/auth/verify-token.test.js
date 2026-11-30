import { generateKeyPairSync } from 'node:crypto'
import Jwt from '@hapi/jwt'
import { describe, test, expect, vi, beforeEach } from 'vitest'
import { verifyToken } from './verify-token.js'
<<<<<<< HEAD
import { readEmfDocuments } from '../server/common/test-helpers/emf-documents.js'
=======
import { config } from '../config/config.js'
import {
  defraIdDiscoveryCall,
  defraIdDiscoveryDocument,
  defraIdJwksCall,
  useDefraIdNetwork
} from '../server/common/test-helpers/defra-id-network.js'
import { recordEcsLogLines } from '../server/common/test-helpers/ecs-log-lines.js'
import { recordEmfDocuments } from '../server/common/test-helpers/emf-documents.js'
>>>>>>> upstream/main

const getTraceIdMock = vi.hoisted(() => vi.fn())

vi.mock('@defra/hapi-tracing', () => ({
  getTraceId: getTraceIdMock
}))

<<<<<<< HEAD
vi.mock('../server/common/helpers/logging/logger.js', () => ({
  createLogger: () => ({
    warn: vi.fn(),
    info: vi.fn(),
    error: vi.fn()
  })
}))
=======
const rsaKeyPair = () => generateKeyPairSync('rsa', { modulusLength: 2048 })

const signedWith = (privateKey) =>
  Jwt.token.generate(
    {
      sub: 'user-123',
      aud: config.get('defraId.clientId'),
      iss: defraIdDiscoveryDocument.issuer
    },
    {
      key: privateKey.export({ type: 'pkcs8', format: 'pem' }),
      algorithm: 'RS256'
    }
  )
>>>>>>> upstream/main

describe('verifyToken', () => {
  const traceId = 'test-trace-id'
  const discoveryCall = { ...defraIdDiscoveryCall, failure: 0 }
  const defraIdKeys = rsaKeyPair()
  const publishedKeys = {
    keys: [defraIdKeys.publicKey.export({ format: 'jwk' })]
  }

  const { serveDiscovery, interceptJwks } = useDefraIdNetwork()
  const emf = recordEmfDocuments()
  const ecsLog = recordEcsLogLines()
  let tracingHeader

  const jwksLine = () => ecsLog.externalCallLine('defra-id/jwks')

  let logSpy

  beforeEach(() => {
<<<<<<< HEAD
    logSpy = vi.spyOn(console, 'log').mockImplementation(() => {})
    configGetMock.mockImplementation((key) => {
      if (key === 'tracing.header') return tracingHeader
      if (key === 'defraId.clientId') return 'test-client-id'
      if (key === 'metrics.namespace') return 'trade-imports-plants-frontend'
    })
=======
    tracingHeader = config.get('tracing.header')
    getTraceIdMock.mockReset()
>>>>>>> upstream/main
    getTraceIdMock.mockReturnValue(traceId)
    serveDiscovery()
  })

<<<<<<< HEAD
  afterEach(() => {
    logSpy.mockRestore()
  })

  test('measures the key fetch as defra-id jwks', async () => {
    getOidcConfigMock.mockResolvedValue({ jwks_uri: 'https://mock/jwks' })
    wreckGetMock.mockResolvedValue({ payload: { keys: [{}] } })
    createPublicKeyMock.mockReturnValue({
      export: vi.fn().mockReturnValue('pem')
    })
    jwtDecodeMock.mockReturnValue({})

    await verifyToken('jwt-token')

    await vi.waitFor(() => expect(readEmfDocuments(logSpy)).toHaveLength(1))
    const [document] = readEmfDocuments(logSpy)
    expect(document.Dependency).toBe('defra-id')
    expect(document.Operation).toBe('jwks')
    expect(document.Interface).toBe('SYN-12')
    expect(document.ExternalCallFailure).toBe(0)
  })

  test('verifies token using first JWK', async () => {
    const token = 'jwt-token'
    const jwksUri = 'https://mock-auth-server/.well-known/jwks'
=======
  test('resolves for a token signed with the key Defra ID publishes, fetched with the trace id, and records a successful defra-id jwks call logged as SYN-12', async () => {
    interceptJwks()
      .matchHeader(tracingHeader, traceId)
      .reply(200, publishedKeys)
>>>>>>> upstream/main

    await expect(
      verifyToken(signedWith(defraIdKeys.privateKey))
    ).resolves.toBeUndefined()

    await vi.waitFor(() =>
      expect(emf.externalCalls()).toEqual([
        discoveryCall,
        { ...defraIdJwksCall, failure: 0 }
      ])
    )
    expect(jwksLine()['log.level']).toBe('info')
    expect(jwksLine().message).toMatch(
      /^External call defra-id\/jwks \(SYN-12\) success in \d+ ms$/
    )
  })

  test('sends an empty tracing header when the request has no trace id', async () => {
    getTraceIdMock.mockReturnValue(undefined)
    interceptJwks().matchHeader(tracingHeader, '').reply(200, publishedKeys)

<<<<<<< HEAD
    await expect(verifyToken('token')).rejects.toThrow('jwks fetch failed')

    await vi.waitFor(() => expect(readEmfDocuments(logSpy)).toHaveLength(1))
    const [document] = readEmfDocuments(logSpy)
    expect(document.Operation).toBe('jwks')
    expect(document.ExternalCallFailure).toBe(1)
    expect(document.Outcome).toBe('failure')
=======
    await expect(
      verifyToken(signedWith(defraIdKeys.privateKey))
    ).resolves.toBeUndefined()
>>>>>>> upstream/main
  })

  test('rejects a token signed with a key Defra ID does not publish', async () => {
    interceptJwks().reply(200, publishedKeys)

    await expect(
      verifyToken(signedWith(rsaKeyPair().privateKey))
    ).rejects.toThrow('Invalid token signature')
  })

  test('rejects a token when Defra ID publishes no keys', async () => {
    interceptJwks().reply(200, { keys: [] })

    await expect(
      verifyToken(signedWith(defraIdKeys.privateKey))
    ).rejects.toMatchObject({
      code: 'ERR_INVALID_ARG_TYPE',
      message:
        'The "key.key" property must be of type object. Received undefined'
    })
  })

  test('rethrows a key fetch Defra ID answers with 503, and records it as a failed defra-id jwks call logged as SYN-12', async () => {
    interceptJwks().reply(503)

    await expect(
      verifyToken(signedWith(defraIdKeys.privateKey))
    ).rejects.toThrow('Service Unavailable')

    await vi.waitFor(() =>
      expect(emf.externalCalls()).toEqual([
        discoveryCall,
        { ...defraIdJwksCall, failure: 1 }
      ])
    )
    expect(jwksLine()['log.level']).toBe('warn')
    expect(jwksLine().http).toEqual({ response: { status_code: 503 } })
    expect(jwksLine().message).toMatch(
      /^External call defra-id\/jwks \(SYN-12\) failure in \d+ ms$/
    )
  })
})
