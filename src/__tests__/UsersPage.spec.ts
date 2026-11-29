import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { nextTick } from 'vue'
import Users from '@/views/Dashboard/Users.vue'
import { clearAccessToken, setConnection } from '@/services/api'

interface MockUser {
  id: string
  email: string
  full_name: string
  role: string
  is_active: boolean
  created_at: string
  last_login_at: string | null
}

interface Call {
  method: string
  url: string
  body: unknown
}

let users: MockUser[]
let calls: Call[]
let container: HTMLElement

function user(id: string, email: string, fullName: string, role: string, active = true): MockUser {
  return { id, email, full_name: fullName, role, is_active: active, created_at: '2026-11-29T00:00:00Z', last_login_at: null }
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

function listResponse() {
  return { items: users, total: users.length, page: 1, page_size: 20, total_pages: 1 }
}

async function installFetchMock() {
  const fetchMock = vi.fn<typeof globalThis.fetch>().mockImplementation(async (input: RequestInfo | URL) => {
    const request = input as Request
    const url = new URL(request.url)
    const body = request.method === 'GET' ? null : await request.clone().text().then((text) => (text ? JSON.parse(text) as unknown : null)).catch(() => null)
    calls.push({ method: request.method, url: url.pathname, body })

    if (request.method === 'GET' && url.pathname === '/api/v1/users') return jsonResponse(listResponse())
    if (request.method === 'POST' && url.pathname === '/api/v1/users') {
      const payload = body as { email: string; full_name: string; password: string; role: string }
      if (users.some((item) => item.email === payload.email)) {
        return jsonResponse({ detail: 'Email already registered' }, 409)
      }
      const created = user('33333333-3333-3333-3333-333333333333', payload.email, payload.full_name, payload.role)
      users.push(created)
      return jsonResponse(created, 201)
    }
    const patchMatch = url.pathname.match(/^\/api\/v1\/users\/([^/]+)$/)
    if (request.method === 'PATCH' && patchMatch) {
      const target = users.find((item) => item.id === patchMatch[1])
      if (!target) return jsonResponse({ detail: 'User not found' }, 404)
      Object.assign(target, body as Record<string, unknown>)
      return jsonResponse(target)
    }
    const resetMatch = url.pathname.match(/^\/api\/v1\/users\/([^/]+)\/reset-password$/)
    if (request.method === 'POST' && resetMatch) {
      if (!users.some((item) => item.id === resetMatch[1])) return jsonResponse({ detail: 'User not found' }, 404)
      return jsonResponse({ detail: 'Password reset' })
    }
    throw new Error(`unexpected request ${request.method} ${request.url}`)
  })
  vi.stubGlobal('fetch', fetchMock)
}

// Dialog dirender lewat Teleport ke document.body, jadi field di dalamnya
// dicari lewat document (pola yang sama seperti Dialog.spec.ts), bukan
// wrapper.find. jsdom tidak punya scrollIntoView — stub agar callback
// fokus dialog tidak melempar unhandled error.
function mountUsers(): VueWrapper {
  container = document.createElement('div')
  document.body.append(container)
  return mount(Users, { attachTo: container, global: { plugins: [createPinia()] } })
}

function setInputValue(id: string, value: string) {
  const el = document.getElementById(id) as HTMLInputElement
  el.value = value
  el.dispatchEvent(new Event('input', { bubbles: true }))
}

function setSelectValue(id: string, value: string) {
  const el = document.getElementById(id) as HTMLSelectElement
  el.value = value
  el.dispatchEvent(new Event('change', { bubbles: true }))
}

async function submitDialogForm() {
  const form = document.querySelector('[role="dialog"] form') as HTMLFormElement
  form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
  await flushPromises()
  await nextTick()
}

beforeEach(() => {
  setActivePinia(createPinia())
  localStorage.clear()
  clearAccessToken()
  setConnection('http://sivera-ui.test', '')
  Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', { configurable: true, value: vi.fn() })
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    callback(0)
    return 0
  })
  users = [
    user('11111111-1111-1111-1111-111111111111', 'admin@sivera.test', 'Admin SIVERA', 'admin'),
    user('22222222-2222-2222-2222-222222222222', 'operator@sivera.test', 'Operator SIVERA', 'operator'),
  ]
  calls = []
  void installFetchMock()
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  localStorage.clear()
  clearAccessToken()
  container?.remove()
})

describe('Users page (Fase 4)', () => {
  it('renders the user list from the API', async () => {
    const wrapper = mountUsers()
    await flushPromises()
    expect(wrapper.text()).toContain('admin@sivera.test')
    expect(wrapper.text()).toContain('Operator SIVERA')
    expect(wrapper.text()).toContain('Halaman 1 dari 1 (2 pengguna)')
    expect(calls.some((call) => call.method === 'GET' && call.url === '/api/v1/users')).toBe(true)
    wrapper.unmount()
  })

  it('creates a user and reloads the list', async () => {
    const wrapper = mountUsers()
    await flushPromises()
    await wrapper.find('[data-user-create]').trigger('click')
    await nextTick()
    setInputValue('user-email', 'viewer@sivera.test')
    setInputValue('user-full-name', 'Viewer Baru')
    setInputValue('user-password', 'rahasia123')
    setSelectValue('user-role', 'viewer')
    await submitDialogForm()

    const created = calls.find((call) => call.method === 'POST' && call.url === '/api/v1/users')
    expect(created?.body).toEqual({
      email: 'viewer@sivera.test',
      full_name: 'Viewer Baru',
      password: 'rahasia123',
      role: 'viewer',
    })
    expect(wrapper.text()).toContain('viewer@sivera.test')
    expect(wrapper.text()).toContain('Halaman 1 dari 1 (3 pengguna)')
    wrapper.unmount()
  })

  it('shows the backend 409 message when the email is already registered', async () => {
    const wrapper = mountUsers()
    await flushPromises()
    await wrapper.find('[data-user-create]').trigger('click')
    await nextTick()
    setInputValue('user-email', 'admin@sivera.test')
    setInputValue('user-full-name', 'Duplikat')
    setInputValue('user-password', 'rahasia123')
    setSelectValue('user-role', 'viewer')
    await submitDialogForm()

    expect(document.body.textContent).toContain('Email already registered')
    expect(document.body.textContent).toContain('Gagal menyimpan pengguna')
    wrapper.unmount()
  })

  it('edits a user role through PATCH', async () => {
    const wrapper = mountUsers()
    await flushPromises()
    await wrapper.find('[data-user-edit="22222222-2222-2222-2222-222222222222"]').trigger('click')
    await nextTick()
    setSelectValue('user-role', 'admin')
    await submitDialogForm()

    const patched = calls.find((call) => call.method === 'PATCH' && call.url === '/api/v1/users/22222222-2222-2222-2222-222222222222')
    expect(patched?.body).toEqual({ full_name: 'Operator SIVERA', role: 'admin', is_active: true })
    wrapper.unmount()
  })

  it('resets a password through the reset endpoint', async () => {
    const wrapper = mountUsers()
    await flushPromises()
    await wrapper.find('[data-user-reset-password="22222222-2222-2222-2222-222222222222"]').trigger('click')
    await nextTick()
    setInputValue('reset-password', 'baru12345')
    setInputValue('reset-password-confirm', 'baru12345')
    await submitDialogForm()

    const reset = calls.find((call) => call.method === 'POST' && call.url === '/api/v1/users/22222222-2222-2222-2222-222222222222/reset-password')
    expect(reset?.body).toEqual({ new_password: 'baru12345' })
    wrapper.unmount()
  })

  it('refuses a mismatched password confirmation without calling the API', async () => {
    const wrapper = mountUsers()
    await flushPromises()
    await wrapper.find('[data-user-reset-password="22222222-2222-2222-2222-222222222222"]').trigger('click')
    await nextTick()
    setInputValue('reset-password', 'baru12345')
    setInputValue('reset-password-confirm', 'beda12345')
    await submitDialogForm()

    expect(document.body.textContent).toContain('tidak sama')
    expect(calls.some((call) => call.url.endsWith('/reset-password'))).toBe(false)
    wrapper.unmount()
  })
})
