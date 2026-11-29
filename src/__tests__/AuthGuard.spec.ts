import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import router from '@/router'
import { REFRESH_TOKEN_STORAGE_KEY, useAuthStore } from '@/stores/auth'
import { clearAccessToken, setConnection } from '@/services/api'

function tokenResponse(access = 'access-1', refresh = 'refresh-1') {
  return {
    access_token: access,
    refresh_token: refresh,
    token_type: 'bearer',
    user: {
      id: '11111111-1111-1111-1111-111111111111',
      email: 'viewer@sivera.test',
      full_name: 'Viewer SIVERA',
      role: 'viewer',
      is_active: true,
      created_at: '2026-11-29T00:00:00Z',
      last_login_at: null,
    },
  }
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

beforeEach(async () => {
  setActivePinia(createPinia())
  localStorage.clear()
  clearAccessToken()
  setConnection('http://sivera-ui.test', '')
  // Kembali ke landing (publik) sebelum tiap kasus; abaikan navigasi duplikat.
  await router.replace('/').catch(() => undefined)
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  localStorage.clear()
  clearAccessToken()
})

describe('dashboard route guard (Fase 3)', () => {
  it('redirects /dashboard to /login without a session or refresh token', async () => {
    await router.push('/dashboard')
    expect(router.currentRoute.value.name).toBe('Login')
    expect(router.currentRoute.value.query.redirect).toBe('/dashboard')
  })

  it('redirects a protected child route to /login, keeping the full target', async () => {
    await router.push('/dashboard/cameras')
    expect(router.currentRoute.value.name).toBe('Login')
    expect(router.currentRoute.value.query.redirect).toBe('/dashboard/cameras')
  })

  it('restores the session with a stored refresh token and lets the user in', async () => {
    localStorage.setItem(REFRESH_TOKEN_STORAGE_KEY, 'refresh-1')
    const fetch = vi.fn<typeof globalThis.fetch>().mockImplementation(async (input: RequestInfo | URL) => {
      const request = input as Request
      if (request.url.endsWith('/api/v1/auth/refresh')) return jsonResponse(tokenResponse())
      throw new Error(`unexpected request ${request.url}`)
    })
    vi.stubGlobal('fetch', fetch)

    await router.push('/dashboard')
    expect(router.currentRoute.value.name).toBe('DashboardHome')
    expect(useAuthStore().isAuthenticated).toBe(true)
    expect(localStorage.getItem(REFRESH_TOKEN_STORAGE_KEY)).toBe('refresh-1')
  })

  it('redirects to /login and clears the token when silent refresh is rejected', async () => {
    localStorage.setItem(REFRESH_TOKEN_STORAGE_KEY, 'refresh-basi')
    const fetch = vi.fn<typeof globalThis.fetch>().mockResolvedValue(
      jsonResponse({ detail: 'Invalid or expired refresh token' }, 401),
    )
    vi.stubGlobal('fetch', fetch)

    await router.push('/dashboard')
    expect(router.currentRoute.value.name).toBe('Login')
    expect(localStorage.getItem(REFRESH_TOKEN_STORAGE_KEY)).toBeNull()
  })

  it('redirects an authenticated user away from /login to the dashboard', async () => {
    const fetch = vi.fn<typeof globalThis.fetch>().mockResolvedValue(jsonResponse(tokenResponse()))
    vi.stubGlobal('fetch', fetch)
    const auth = useAuthStore()
    await auth.login('viewer@sivera.test', 'rahasia')
    expect(auth.isAuthenticated).toBe(true)

    await router.push('/login')
    expect(router.currentRoute.value.name).toBe('DashboardHome')
  })

  it('lets anonymous users open the public camera view', async () => {
    await router.push('/public/cameras/aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee')
    expect(router.currentRoute.value.name).toBe('PublicCameraView')
  })

  it('lets anonymous users open the landing page', async () => {
    await router.push('/')
    expect(router.currentRoute.value.name).toBe('LandingPage')
  })
})
