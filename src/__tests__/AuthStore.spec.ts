import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { REFRESH_TOKEN_STORAGE_KEY, useAuthStore, type AuthUser } from '@/stores/auth'
import {
  apiClient,
  cameraPath,
  clearAccessToken,
  setConnection,
  setSessionExpiredHandler,
  setSessionRefreshHandler,
} from '@/services/api'

const userFixture: AuthUser = {
  id: '11111111-1111-1111-1111-111111111111',
  email: 'admin@sivera.test',
  full_name: 'Admin SIVERA',
  role: 'admin',
  is_active: true,
  created_at: '2026-11-29T00:00:00Z',
  last_login_at: null,
}

function tokenResponse(access = 'access-1', refresh = 'refresh-1', user: AuthUser = userFixture) {
  return { access_token: access, refresh_token: refresh, token_type: 'bearer', user }
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

beforeEach(() => {
  setActivePinia(createPinia())
  localStorage.clear()
  clearAccessToken()
  setSessionRefreshHandler(null)
  setSessionExpiredHandler(null)
  setConnection('http://sivera-ui.test', '')
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  localStorage.clear()
  clearAccessToken()
  setSessionRefreshHandler(null)
  setSessionExpiredHandler(null)
})

describe('auth store login', () => {
  it('stores tokens in memory + localStorage and the user on success', async () => {
    const fetch = vi.fn<typeof globalThis.fetch>().mockResolvedValue(jsonResponse(tokenResponse()))
    vi.stubGlobal('fetch', fetch)
    const auth = useAuthStore()

    expect(await auth.login('admin@sivera.test', 'rahasia')).toBe(true)
    expect(auth.isAuthenticated).toBe(true)
    expect(auth.user?.email).toBe('admin@sivera.test')
    expect(auth.role).toBe('admin')
    expect(auth.isAdmin).toBe(true)
    expect(localStorage.getItem(REFRESH_TOKEN_STORAGE_KEY)).toBe('refresh-1')

    const request = fetch.mock.calls[0]![0] as Request
    expect(request.url).toBe('http://sivera-ui.test/api/v1/auth/login')
    expect(request.headers.get('Authorization')).toBeNull()
    const body = await request.json() as Record<string, unknown>
    expect(body).toEqual({ email: 'admin@sivera.test', password: 'rahasia' })
  })

  it('maps 401 to a wrong-credentials message without storing a session', async () => {
    const fetch = vi.fn<typeof globalThis.fetch>().mockResolvedValue(jsonResponse({ detail: 'Invalid email or password' }, 401))
    vi.stubGlobal('fetch', fetch)
    const auth = useAuthStore()

    expect(await auth.login('admin@sivera.test', 'salah')).toBe(false)
    expect(auth.isAuthenticated).toBe(false)
    expect(auth.error).toBe('Email atau kata sandi salah.')
    expect(localStorage.getItem(REFRESH_TOKEN_STORAGE_KEY)).toBeNull()
  })

  it('exposes role helpers: only operator may start measurements', () => {
    const auth = useAuthStore()
    for (const [role, canStart, canManage] of [
      ['admin', false, true],
      ['operator', true, false],
      ['viewer', false, false],
    ] as const) {
      auth.user = { ...userFixture, role }
      auth.accessToken = 'access-fixture'
      expect(auth.role).toBe(role)
      expect(auth.canStartMeasurement).toBe(canStart)
      expect(auth.canManageCameras).toBe(canManage)
    }
  })
})

describe('auth store refresh', () => {
  it('rotates tokens and keeps the session', async () => {
    localStorage.setItem(REFRESH_TOKEN_STORAGE_KEY, 'refresh-1')
    const fetch = vi.fn<typeof globalThis.fetch>().mockResolvedValue(jsonResponse(tokenResponse('access-2', 'refresh-2')))
    vi.stubGlobal('fetch', fetch)
    const auth = useAuthStore()

    expect(await auth.restore()).toBe(true)
    expect(auth.isAuthenticated).toBe(true)
    expect(localStorage.getItem(REFRESH_TOKEN_STORAGE_KEY)).toBe('refresh-2')

    const request = fetch.mock.calls[0]![0] as Request
    expect(request.url).toBe('http://sivera-ui.test/api/v1/auth/refresh')
    expect(await request.json()).toEqual({ refresh_token: 'refresh-1' })
  })

  it('clears the session when the refresh token is rejected (401)', async () => {
    localStorage.setItem(REFRESH_TOKEN_STORAGE_KEY, 'refresh-basi')
    const fetch = vi.fn<typeof globalThis.fetch>().mockResolvedValue(jsonResponse({ detail: 'Invalid or expired refresh token' }, 401))
    vi.stubGlobal('fetch', fetch)
    const auth = useAuthStore()

    expect(await auth.restore()).toBe(false)
    expect(auth.isAuthenticated).toBe(false)
    expect(localStorage.getItem(REFRESH_TOKEN_STORAGE_KEY)).toBeNull()
  })

  it('keeps the refresh token on network failure for a later retry', async () => {
    localStorage.setItem(REFRESH_TOKEN_STORAGE_KEY, 'refresh-1')
    const fetch = vi.fn<typeof globalThis.fetch>().mockRejectedValue(new TypeError('Network error'))
    vi.stubGlobal('fetch', fetch)
    const auth = useAuthStore()

    expect(await auth.restore()).toBe(false)
    expect(localStorage.getItem(REFRESH_TOKEN_STORAGE_KEY)).toBe('refresh-1')
  })
})

describe('auth store logout', () => {
  it('revokes the refresh token on the backend, then clears local state', async () => {
    const fetch = vi.fn<typeof globalThis.fetch>()
      .mockResolvedValueOnce(jsonResponse(tokenResponse()))
      .mockResolvedValueOnce(jsonResponse({ detail: 'Logged out' }))
    vi.stubGlobal('fetch', fetch)
    const auth = useAuthStore()
    await auth.login('admin@sivera.test', 'rahasia')

    await auth.logout()
    expect(auth.isAuthenticated).toBe(false)
    expect(localStorage.getItem(REFRESH_TOKEN_STORAGE_KEY)).toBeNull()

    const request = fetch.mock.calls[1]![0] as Request
    expect(request.url).toBe('http://sivera-ui.test/api/v1/auth/logout')
    expect(request.headers.get('Authorization')).toBe('Bearer access-1')
    expect(await request.json()).toEqual({ refresh_token: 'refresh-1' })
  })

  it('still clears local state when the backend logout call fails', async () => {
    const fetch = vi.fn<typeof globalThis.fetch>()
      .mockResolvedValueOnce(jsonResponse(tokenResponse()))
      .mockResolvedValueOnce(jsonResponse({ detail: 'Invalid or expired access token' }, 401))
    vi.stubGlobal('fetch', fetch)
    const auth = useAuthStore()
    await auth.login('admin@sivera.test', 'rahasia')

    await auth.logout()
    expect(auth.isAuthenticated).toBe(false)
    expect(localStorage.getItem(REFRESH_TOKEN_STORAGE_KEY)).toBeNull()
  })
})

describe('401 refresh retry on the API client', () => {
  function registerHandlers(auth: ReturnType<typeof useAuthStore>, onExpired: () => void) {
    setSessionRefreshHandler(async () => {
      const hadSession = auth.isAuthenticated || auth.hasRefreshToken
      const refreshed = await auth.refresh()
      return { refreshed, sessionDead: !refreshed && hadSession && !auth.hasRefreshToken }
    })
    setSessionExpiredHandler(onExpired)
  }

  it('refreshes once and retries the failed request with the new token', async () => {
    const fetch = vi.fn<typeof globalThis.fetch>().mockResolvedValue(jsonResponse(tokenResponse()))
    vi.stubGlobal('fetch', fetch)
    const auth = useAuthStore()
    await auth.login('admin@sivera.test', 'rahasia')
    const onExpired = vi.fn()
    registerHandlers(auth, onExpired)

    let cameraCalls = 0
    fetch.mockImplementation(async (input: RequestInfo | URL) => {
      const request = input as Request
      if (request.url.endsWith('/api/v1/auth/refresh')) return jsonResponse(tokenResponse('access-2', 'refresh-2'))
      if (request.url.endsWith('/api/v1/cameras')) {
        cameraCalls += 1
        return cameraCalls === 1
          ? jsonResponse({ detail: 'Invalid or expired access token' }, 401)
          : jsonResponse({ items: [], total: 0 })
      }
      throw new Error(`unexpected request ${request.url}`)
    })

    const response = await apiClient.get(cameraPath())
    expect(response.data).toEqual({ items: [], total: 0 })
    expect(cameraCalls).toBe(2)
    expect(onExpired).not.toHaveBeenCalled()
    expect(localStorage.getItem(REFRESH_TOKEN_STORAGE_KEY)).toBe('refresh-2')
    const calls = fetch.mock.calls
    const retried = calls[calls.length - 1]![0] as Request
    expect(retried.headers.get('Authorization')).toBe('Bearer access-2')
  })

  it('calls the expired handler when refresh is rejected', async () => {
    const fetch = vi.fn<typeof globalThis.fetch>().mockResolvedValue(jsonResponse(tokenResponse()))
    vi.stubGlobal('fetch', fetch)
    const auth = useAuthStore()
    await auth.login('admin@sivera.test', 'rahasia')
    const onExpired = vi.fn()
    registerHandlers(auth, onExpired)

    fetch.mockImplementation(async (input: RequestInfo | URL) => {
      const request = input as Request
      if (request.url.endsWith('/api/v1/auth/refresh')) {
        return jsonResponse({ detail: 'Invalid or expired refresh token' }, 401)
      }
      return jsonResponse({ detail: 'Invalid or expired access token' }, 401)
    })

    await expect(apiClient.get(cameraPath())).rejects.toMatchObject({ status: 401 })
    expect(onExpired).toHaveBeenCalledTimes(1)
    expect(auth.isAuthenticated).toBe(false)
    expect(localStorage.getItem(REFRESH_TOKEN_STORAGE_KEY)).toBeNull()
  })

  it('does not retry the login request itself on 401', async () => {
    const fetch = vi.fn<typeof globalThis.fetch>().mockResolvedValue(jsonResponse({ detail: 'Invalid email or password' }, 401))
    vi.stubGlobal('fetch', fetch)
    const auth = useAuthStore()
    const refreshSpy = vi.fn(async () => ({ refreshed: false, sessionDead: false }))
    setSessionRefreshHandler(refreshSpy)

    expect(await auth.login('admin@sivera.test', 'salah')).toBe(false)
    expect(refreshSpy).not.toHaveBeenCalled()
    expect(fetch).toHaveBeenCalledTimes(1)
  })
})
