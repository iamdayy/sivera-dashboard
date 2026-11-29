<template>
  <div class="flex min-h-screen items-center justify-center bg-frame px-4 py-8">
    <Card class="w-full max-w-md">
      <div class="card-header">
        <h1 class="card-title">Masuk ke SIVERA</h1>
        <p class="card-description">Masuk dengan akun pengguna Anda untuk mengelola kamera dan pengukuran.</p>
      </div>
      <div class="card-content">
        <form class="space-y-4" @submit.prevent="submit">
          <div class="space-y-2">
            <Label for="login-email">Email</Label>
            <Input
              id="login-email"
              v-model="email"
              type="email"
              required
              autocomplete="username"
              placeholder="nama@contoh.id"
              class="input"
            />
          </div>

          <div class="space-y-2">
            <Label for="login-password">Kata sandi</Label>
            <Input
              id="login-password"
              v-model="password"
              type="password"
              required
              autocomplete="current-password"
              placeholder="Kata sandi Anda"
              class="input"
            />
          </div>

          <div v-if="authStore.error" class="rounded-md bg-negative/10 p-3 text-sm text-negative" role="alert">
            {{ authStore.error }}
          </div>

          <Button type="submit" variant="primary" class="min-h-11 w-full" :disabled="authStore.status === 'loading'">
            {{ authStore.status === 'loading' ? 'Memeriksa...' : 'Masuk' }}
          </Button>
        </form>

        <p class="mt-4 text-sm text-text-muted">
          Belum punya akun? Minta Admin membuatkan akun untuk Anda.
          API key mesin tetap dikonfigurasi di Pengaturan setelah masuk.
        </p>
      </div>
    </Card>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import Button from '@/components/ui/Button.vue'
import Card from '@/components/ui/Card.vue'
import Input from '@/components/ui/Input.vue'
import Label from '@/components/ui/Label.vue'

const router = useRouter()
const route = useRoute()
const authStore = useAuthStore()

const email = ref('')
const password = ref('')

function redirectTarget(): string {
  const redirect = route.query.redirect
  if (typeof redirect === 'string' && redirect.startsWith('/') && !redirect.startsWith('//')) return redirect
  return '/dashboard'
}

async function submit(): Promise<void> {
  const ok = await authStore.login(email.value.trim(), password.value)
  if (!ok) return
  password.value = ''
  await router.push(redirectTarget())
}

onMounted(() => {
  // Pengguna yang sudah login tidak perlu melihat halaman ini.
  if (authStore.isAuthenticated) void router.replace(redirectTarget())
})
</script>
