import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import router from '@/router'
import { useAuthStore, type AuthUser } from '@/stores/auth'
import { clearAccessToken, setConnection } from '@/services/api'

function userWithRole(role: AuthUser['role']): AuthUser {
  return {
    id: '11111111-1111-1111-1111-111111111111',
    email: `${role}@sivera.test`,
    full_name: `Pengguna ${role}`,
    role,
    is_active: true,
    created_at: '2026-11-29T00:00:00Z',
    last_login_at: null,
  }
}

function loginAs(role: AuthUser['role']) {
  const auth = useAuthStore()
  auth.user = userWithRole(role)
  auth.accessToken = 'access-fixture'
  expect(auth.isAuthenticated).toBe(true)
}

beforeEach(async () => {
  setActivePinia(createPinia())
  localStorage.clear()
  clearAccessToken()
  setConnection('http://sivera-ui.test', '')
  await router.replace('/').catch(() => undefined)
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  localStorage.clear()
  clearAccessToken()
})

describe('admin route guard meta.roles (Fase 4)', () => {
  it('lets an Admin open /dashboard/users', async () => {
    loginAs('admin')
    await router.push('/dashboard/users')
    expect(router.currentRoute.value.name).toBe('Users')
  })

  it('lets an Admin open /dashboard/api-keys', async () => {
    loginAs('admin')
    await router.push('/dashboard/api-keys')
    expect(router.currentRoute.value.name).toBe('ApiKeys')
  })

  it('redirects an Operator from /dashboard/users to the dashboard', async () => {
    loginAs('operator')
    await router.push('/dashboard/users')
    expect(router.currentRoute.value.name).toBe('DashboardHome')
  })

  it('redirects a Viewer from /dashboard/api-keys to the dashboard', async () => {
    loginAs('viewer')
    await router.push('/dashboard/api-keys')
    expect(router.currentRoute.value.name).toBe('DashboardHome')
  })

  it('redirects an Operator from /dashboard/api-keys to the dashboard', async () => {
    loginAs('operator')
    await router.push('/dashboard/api-keys')
    expect(router.currentRoute.value.name).toBe('DashboardHome')
  })
})
