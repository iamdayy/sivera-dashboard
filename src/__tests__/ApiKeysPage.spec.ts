import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { nextTick } from 'vue'
import ApiKeys from '@/views/Dashboard/ApiKeys.vue'
import { clearAccessToken, setConnection } from '@/services/api'

interface MockKey {
  id: string
  name: string
  scopes: string[]
  camera_id: string | null
  is_active: boolean
  expires_at: string | null
  last_used_at: string | null
  created_at: string
  created_by_user_id: string | null
}

interface Call {
  method: string
  url: string
  body: unknown
}

let keys: MockKey[]
let calls: Call[]
let container: HTMLElement

const PLAIN_KEY = 'wst_test_plain_123'

function keyItem(id: string, name: string, scopes: string[], active = true): MockKey {
  return {
    id,
    name,
    scopes,
    camera_id: null,
    is_active: active,
    expires_at: null,
    last_used_at: null,
    created_at: '2026-11-29T00:00:00Z',
    created_by_user_id: null,
  }
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

function listResponse() {
  return { items: keys, total: keys.length, page: 1, page_size: 20, total_pages: 1 }
}

async function installFetchMock() {
  const fetchMock = vi.fn<typeof globalThis.fetch>().mockImplementation(async (input: RequestInfo | URL) => {
    const request = input as Request
    const url = new URL(request.url)
    const body = request.method === 'GET' ? null : await request.clone().text().then((text) => (text ? JSON.parse(text) as unknown : null)).catch(() => null)
    calls.push({ method: request.method, url: url.pathname, body })

    if (request.method === 'GET' && url.pathname === '/api/v1/api-keys') return jsonResponse(listResponse())
    if (request.method === 'POST' && url.pathname === '/api/v1/api-keys') {
      const payload = body as { name: string; scopes: string[]; camera_id: string | null; expires_at: string | null }
      const created = keyItem('33333333-3333-3333-3333-333333333333', payload.name, payload.scopes)
      keys.push(created)
      return jsonResponse({ ...created, api_key: PLAIN_KEY }, 201)
    }
    const keyMatch = url.pathname.match(/^\/api\/v1\/api-keys\/([^/]+)$/)
    if (request.method === 'PATCH' && keyMatch) {
      const target = keys.find((item) => item.id === keyMatch[1])
      if (!target) return jsonResponse({ detail: 'API key not found' }, 404)
      Object.assign(target, body as Record<string, unknown>)
      return jsonResponse(target)
    }
    if (request.method === 'DELETE' && keyMatch) {
      const target = keys.find((item) => item.id === keyMatch[1])
      if (!target) return jsonResponse({ detail: 'API key not found' }, 404)
      target.is_active = false
      return new Response(null, { status: 204 })
    }
    throw new Error(`unexpected request ${request.method} ${request.url}`)
  })
  vi.stubGlobal('fetch', fetchMock)
}

// Dialog dirender lewat Teleport ke document.body, jadi field di dalamnya
// dicari lewat document (pola yang sama seperti Dialog.spec.ts), bukan
// wrapper.find. jsdom tidak punya scrollIntoView — stub agar callback
// fokus dialog tidak melempar unhandled error.
function mountApiKeys(): VueWrapper {
  container = document.createElement('div')
  document.body.append(container)
  return mount(ApiKeys, { attachTo: container, global: { plugins: [createPinia()] } })
}

function setInputValue(id: string, value: string) {
  const el = document.getElementById(id) as HTMLInputElement
  el.value = value
  el.dispatchEvent(new Event('input', { bubbles: true }))
}

async function setCheckboxValue(scope: string, checked: boolean) {
  const el = document.querySelector<HTMLInputElement>(`input[type="checkbox"][value="${scope}"]`)
  if (!el) throw new Error(`checkbox ${scope} not found`)
  el.checked = checked
  el.dispatchEvent(new Event('change', { bubbles: true }))
  // Tunggu render ulang: handler change v-model checkbox membaca
  // el._modelValue dari render terakhir — tanpa tick, perubahan kedua
  // menimpa yang pertama (bukan bug produksi: klik manusia selalu
  // terpisah oleh render).
  await nextTick()
}

async function submitDialogForm() {
  const form = document.querySelector('[role="dialog"] form') as HTMLFormElement
  form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
  await flushPromises()
  await nextTick()
}

function clickButtonByText(text: string) {
  const button = [...document.querySelectorAll('button')].find((item) => item.textContent?.trim() === text)
  if (!button) throw new Error(`button "${text}" not found`)
  button.dispatchEvent(new MouseEvent('click', { bubbles: true }))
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
  keys = [
    keyItem('11111111-1111-1111-1111-111111111111', 'Integrasi gudang', ['camera:read', 'predict:read']),
    keyItem('22222222-2222-2222-2222-222222222222', 'Key lama', ['camera:read'], false),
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

describe('ApiKeys page (Fase 4)', () => {
  it('renders the key list without ever showing a plain key', async () => {
    const wrapper = mountApiKeys()
    await flushPromises()
    expect(wrapper.text()).toContain('Integrasi gudang')
    expect(wrapper.text()).toContain('camera:read')
    expect(wrapper.text()).toContain('Halaman 1 dari 1 (2 key)')
    expect(wrapper.html()).not.toContain(PLAIN_KEY)
    expect(wrapper.html()).not.toContain('key_hash')
    wrapper.unmount()
  })

  it('shows the plain key exactly once after creation, with a copy button', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
    const wrapper = mountApiKeys()
    await flushPromises()
    await wrapper.find('[data-api-key-create]').trigger('click')
    await nextTick()
    setInputValue('api-key-name', 'Key baru')
    await setCheckboxValue('camera:read', true)
    await setCheckboxValue('predict:read', true)
    await submitDialogForm()

    const created = calls.find((call) => call.method === 'POST' && call.url === '/api/v1/api-keys')
    expect(created?.body).toEqual({ name: 'Key baru', scopes: ['camera:read', 'predict:read'], camera_id: null, expires_at: null })
    const shown = wrapper.find('[data-created-api-key]')
    expect(shown.exists()).toBe(true)
    expect(shown.text()).toBe(PLAIN_KEY)
    expect(wrapper.text()).toContain('hanya ditampilkan sekali')

    await flushPromises()
    clickButtonByText('Salin')
    expect(writeText).toHaveBeenCalledWith(PLAIN_KEY)
    await flushPromises()
    await nextTick()
    expect(wrapper.text()).toContain('Disalin')

    // Setelah ditutup, key tidak muncul lagi di mana pun.
    clickButtonByText('Saya sudah menyalinnya')
    await nextTick()
    expect(wrapper.find('[data-created-api-key]').exists()).toBe(false)
    expect(wrapper.html()).not.toContain(PLAIN_KEY)
    wrapper.unmount()
  })

  it('refuses creation without any scope and does not call the API', async () => {
    const wrapper = mountApiKeys()
    await flushPromises()
    await wrapper.find('[data-api-key-create]').trigger('click')
    await nextTick()
    setInputValue('api-key-name', 'Tanpa scope')
    await submitDialogForm()

    expect(document.body.textContent).toContain('Pilih minimal satu scope')
    expect(calls.some((call) => call.method === 'POST' && call.url === '/api/v1/api-keys')).toBe(false)
    wrapper.unmount()
  })

  it('revokes a key through DELETE and marks it as revoked', async () => {
    const wrapper = mountApiKeys()
    await flushPromises()
    await wrapper.find('[data-api-key-revoke="11111111-1111-1111-1111-111111111111"]').trigger('click')
    await nextTick()
    clickButtonByText('Cabut Key')
    await flushPromises()
    await nextTick()

    expect(calls.some((call) => call.method === 'DELETE' && call.url === '/api/v1/api-keys/11111111-1111-1111-1111-111111111111')).toBe(true)
    expect(wrapper.text()).toContain('Dicabut')
    wrapper.unmount()
  })

  it('edits a key name through PATCH', async () => {
    const wrapper = mountApiKeys()
    await flushPromises()
    await wrapper.find('[data-api-key-edit="11111111-1111-1111-1111-111111111111"]').trigger('click')
    await nextTick()
    setInputValue('api-key-name', 'Integrasi gudang v2')
    await submitDialogForm()

    const patched = calls.find((call) => call.method === 'PATCH' && call.url === '/api/v1/api-keys/11111111-1111-1111-1111-111111111111')
    expect(patched?.body).toEqual({
      name: 'Integrasi gudang v2',
      scopes: ['camera:read', 'predict:read'],
      camera_id: null,
      is_active: true,
      expires_at: null,
    })
    expect(wrapper.text()).toContain('Integrasi gudang v2')
    wrapper.unmount()
  })
})
