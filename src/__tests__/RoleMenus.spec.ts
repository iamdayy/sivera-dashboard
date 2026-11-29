import { beforeEach, describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import Sidebar from '@/components/layout/Sidebar.vue'
import { useAuthStore, type AuthUser } from '@/stores/auth'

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

function mountSidebar() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: { template: '<div />' } },
      { path: '/dashboard', component: { template: '<div />' } },
      { path: '/dashboard/predictions', component: { template: '<div />' } },
      { path: '/dashboard/cameras', component: { template: '<div />' } },
      { path: '/dashboard/settings', component: { template: '<div />' } },
      { path: '/login', component: { template: '<div />' } },
    ],
  })
  const wrapper = mount(Sidebar, {
    global: { plugins: [router] },
    attachTo: document.body,
  })
  return { wrapper, router }
}

beforeEach(() => {
  setActivePinia(createPinia())
})

describe('sidebar menus per role (Fase 3)', () => {
  it.each([
    ['admin', ['Ringkasan', 'Hasil', 'Kamera', 'Pengguna', 'API Keys', 'Pengaturan']],
    ['operator', ['Ringkasan', 'Hasil', 'Pengaturan']],
    ['viewer', ['Ringkasan', 'Hasil', 'Pengaturan']],
  ] as const)('shows %s menus for %s', async (role, expectedLabels) => {
    const auth = useAuthStore()
    auth.user = userWithRole(role)
    auth.accessToken = 'access-fixture'
    expect(auth.isAuthenticated).toBe(true)

    const { wrapper } = mountSidebar()
    await wrapper.vm.$nextTick()
    const labels = wrapper.findAll('nav a').map((link) => link.text().trim())
    expect(labels).toEqual(expectedLabels)
    wrapper.unmount()
  })

  it('hides the camera menu when nobody is logged in', async () => {
    const { wrapper } = mountSidebar()
    await wrapper.vm.$nextTick()
    const labels = wrapper.findAll('nav a').map((link) => link.text().trim())
    expect(labels).toEqual(['Ringkasan', 'Hasil', 'Pengaturan'])
    wrapper.unmount()
  })

  it('shows the user email, role, and a logout button when logged in', async () => {
    const auth = useAuthStore()
    auth.user = userWithRole('operator')
    auth.accessToken = 'access-fixture'

    const { wrapper } = mountSidebar()
    await wrapper.vm.$nextTick()
    expect(wrapper.text()).toContain('operator@sivera.test')
    expect(wrapper.text()).toContain('Operator')
    expect(wrapper.text()).toContain('Keluar')
    wrapper.unmount()
  })
})
