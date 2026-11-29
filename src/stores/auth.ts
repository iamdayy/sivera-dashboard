import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { apiClient, clearAccessToken, normalizeApiError, setAccessToken } from '@/services/api'

export type UserRole = 'admin' | 'operator' | 'viewer'

export interface AuthUser {
  id: string
  email: string
  full_name: string
  role: UserRole
  is_active: boolean
  created_at: string
  last_login_at: string | null
}

interface TokenResponse {
  access_token: string
  refresh_token: string
  token_type: string
  user: AuthUser
}

export const REFRESH_TOKEN_STORAGE_KEY = 'sivera_refresh_token'

export const ROLE_LABELS: Record<UserRole, string> = {
  admin: 'Admin',
  operator: 'Operator',
  viewer: 'Viewer',
}

export const useAuthStore = defineStore('auth', () => {
  // Access token hanya di memori (state Pinia) — tidak pernah ditulis ke
  // localStorage. Refresh token disimpan di localStorage agar sesi bisa
  // dipulihkan diam-diam saat aplikasi dibuka (alternatif §7.2 rencana
  // RBAC; backend tidak memakai HttpOnly cookie).
  const accessToken = ref('')
  const user = ref<AuthUser | null>(null)
  const status = ref<'idle' | 'loading' | 'authenticated' | 'error'>('idle')
  const error = ref('')
  const refreshToken = ref(localStorage.getItem(REFRESH_TOKEN_STORAGE_KEY) ?? '')

  const isAuthenticated = computed(() => Boolean(accessToken.value && user.value))
  const hasRefreshToken = computed(() => Boolean(refreshToken.value))
  const role = computed(() => user.value?.role ?? null)
  const isAdmin = computed(() => role.value === 'admin')
  const isOperator = computed(() => role.value === 'operator')
  const isViewer = computed(() => role.value === 'viewer')
  const roleLabel = computed(() => (user.value ? ROLE_LABELS[user.value.role] : ''))

  // UC8 (memulai pengukuran) hanya Operator: Admin tidak punya scope
  // predict:write (D7), Viewer hanya baca. Penegakan sebenarnya di backend.
  const canStartMeasurement = computed(() => role.value === 'operator')
  // Menu Kamera/Kalibrasi/Referensi Tanah hanya Admin (UC5–UC7 Admin-only).
  const canManageCameras = computed(() => role.value === 'admin')

  let refreshInFlight: Promise<boolean> | null = null

  function applyTokens(data: TokenResponse): void {
    accessToken.value = data.access_token
    setAccessToken(data.access_token)
    refreshToken.value = data.refresh_token
    localStorage.setItem(REFRESH_TOKEN_STORAGE_KEY, data.refresh_token)
    user.value = data.user
    status.value = 'authenticated'
    error.value = ''
  }

  function clearSession(): void {
    accessToken.value = ''
    clearAccessToken()
    refreshToken.value = ''
    localStorage.removeItem(REFRESH_TOKEN_STORAGE_KEY)
    user.value = null
    status.value = 'idle'
    error.value = ''
  }

  async function login(email: string, password: string): Promise<boolean> {
    status.value = 'loading'
    error.value = ''
    try {
      const { data } = await apiClient.post<TokenResponse>('/api/v1/auth/login', { email, password })
      applyTokens(data)
      return true
    } catch (caught) {
      clearSession()
      status.value = 'error'
      error.value = normalizeApiError(caught).status === 401
        ? 'Email atau kata sandi salah.'
        : normalizeApiError(caught).message
      return false
    }
  }

  async function refresh(): Promise<boolean> {
    if (refreshInFlight) return refreshInFlight
    refreshInFlight = (async () => {
      // Baca ulang localStorage bila ref kosong: store bisa dibuat sebelum
      // token ditulis (mis. guard jalan sebelum login pertama selesai).
      const token = refreshToken.value || localStorage.getItem(REFRESH_TOKEN_STORAGE_KEY) || ''
      if (!token) return false
      try {
        const { data } = await apiClient.post<TokenResponse>('/api/v1/auth/refresh', { refresh_token: token })
        applyTokens(data)
        return true
      } catch (caught) {
        // Hanya refresh token yang tidak valid/kedaluwarsa yang mengakhiri
        // sesi. Gangguan jaringan mempertahankan token untuk percobaan berikut.
        if (normalizeApiError(caught).status === 401) clearSession()
        return false
      } finally {
        refreshInFlight = null
      }
    })()
    return refreshInFlight
  }

  /** Pulihkan sesi saat aplikasi dibuka (silent refresh), bila ada token. */
  async function restore(): Promise<boolean> {
    if (isAuthenticated.value) return true
    if (!hasRefreshToken.value) return false
    return refresh()
  }

  async function logout(): Promise<void> {
    const token = refreshToken.value
    try {
      // Logout backend butuh Bearer (access token) + refresh token di body.
      // Kegagalan apa pun tetap membersihkan sesi lokal (best effort).
      if (token) await apiClient.post('/api/v1/auth/logout', { refresh_token: token })
    } catch {
      // Abaikan — sesi lokal tetap dibersihkan di bawah.
    }
    clearSession()
  }

  return {
    accessToken,
    user,
    status,
    error,
    isAuthenticated,
    hasRefreshToken,
    role,
    roleLabel,
    isAdmin,
    isOperator,
    isViewer,
    canStartMeasurement,
    canManageCameras,
    login,
    refresh,
    restore,
    logout,
    clearSession,
  }
})
