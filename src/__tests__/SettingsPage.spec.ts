import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { mount } from '@vue/test-utils'
import Settings from '@/views/Dashboard/Settings.vue'
import { clearAccessToken, setConnection } from '@/services/api'

beforeEach(() => {
  setActivePinia(createPinia())
  localStorage.clear()
  clearAccessToken()
  setConnection('http://sivera-ui.test', '')
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  localStorage.clear()
  clearAccessToken()
})

describe('Settings page without the API key input (Fase 4)', () => {
  it('does not render an API key input anymore', () => {
    const wrapper = mount(Settings, { global: { plugins: [createPinia()] } })
    expect(wrapper.find('#api-key').exists()).toBe(false)
    expect(wrapper.text()).not.toContain('Masukkan API Key Anda')
    wrapper.unmount()
  })

  it('still lets the admin configure the API base URL', () => {
    const wrapper = mount(Settings, { global: { plugins: [createPinia()] } })
    expect(wrapper.find('#api-base-url').exists()).toBe(true)
    expect(wrapper.text()).toContain('API key kini dikelola Admin di halaman API Keys')
    wrapper.unmount()
  })
})
