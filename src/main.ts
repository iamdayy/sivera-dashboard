import { createPinia } from 'pinia'
import { createApp } from 'vue'
import '@fontsource/ibm-plex-sans/400.css'
import '@fontsource/ibm-plex-sans/500.css'
import '@fontsource/ibm-plex-sans/600.css'
import '@fontsource/ibm-plex-mono/400.css'
import '@fontsource/ibm-plex-mono/500.css'
import './style.css'

import App from './App.vue'
import router from './router'
import { setSessionExpiredHandler, setSessionRefreshHandler } from '@/services/api'
import { useAuthStore } from '@/stores/auth'

const app = createApp(App)

app.use(createPinia())
app.use(router)

// Fase 3 RBAC: bila request Bearer dijawab 401, coba refresh sekali.
// Refresh yang gagal karena token tidak valid mengakhiri sesi: bersihkan
// store dan kembalikan pengguna ke /login (hanya bila sedang di /dashboard).
setSessionRefreshHandler(async () => {
  const auth = useAuthStore()
  const hadSession = auth.isAuthenticated || auth.hasRefreshToken
  const refreshed = await auth.refresh()
  return { refreshed, sessionDead: !refreshed && hadSession && !auth.hasRefreshToken }
})
setSessionExpiredHandler(() => {
  const auth = useAuthStore()
  auth.clearSession()
  if (router.currentRoute.value.path.startsWith('/dashboard')) {
    void router.push({ name: 'Login', query: { redirect: router.currentRoute.value.fullPath } })
  }
})

app.mount('#app')

// Silent refresh saat boot: pulihkan sesi bila refresh token tersimpan.
void useAuthStore().restore()
