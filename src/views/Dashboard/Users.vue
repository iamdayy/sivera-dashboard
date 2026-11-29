<template>
  <div class="space-y-6">
    <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
      <h1 class="text-2xl font-bold text-text">Pengguna</h1>
      <Button variant="primary" @click="openCreateDialog" data-user-create>
        <Users class="w-4 h-4" aria-hidden="true" />
        Tambah Pengguna
      </Button>
    </div>

    <div v-if="loading" class="loading-state" role="status" aria-label="Memuat daftar pengguna">
      <div class="spinner" aria-hidden="true" />
      Memuat data pengguna...
    </div>

    <div v-else-if="loadError" class="error-state" role="alert">
      <AlertCircle class="w-6 h-6" aria-hidden="true" />
      <p class="error-state-title">Gagal memuat data pengguna</p>
      <p class="error-state-description">{{ loadError }}</p>
      <Button variant="outline" @click="fetchUsers" class="btn-sm">Coba Lagi</Button>
    </div>

    <div v-else class="card overflow-hidden">
      <div class="table-container">
        <table class="table" aria-label="Daftar pengguna">
          <thead>
            <tr>
              <th scope="col">Nama</th>
              <th scope="col">Peran</th>
              <th scope="col">Status</th>
              <th scope="col">Login Terakhir</th>
              <th scope="col">Dibuat</th>
              <th scope="col">Aksi</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="user in users" :key="user.id">
              <td class="min-w-[200px] max-w-[300px]">
                <div class="font-medium text-text truncate">{{ user.full_name }}</div>
                <div class="font-mono text-xs text-text-muted truncate">{{ user.email }}</div>
              </td>
              <td>
                <Badge :class="roleBadgeClass(user.role)">{{ roleLabel(user.role) }}</Badge>
              </td>
              <td>
                <Badge :class="user.is_active ? 'badge-positive' : 'badge-neutral'">
                  {{ user.is_active ? 'Aktif' : 'Nonaktif' }}
                </Badge>
              </td>
              <td class="text-text-muted">{{ formatDateTime(user.last_login_at) }}</td>
              <td class="text-text-muted">{{ formatDateTime(user.created_at) }}</td>
              <td>
                <div class="flex flex-wrap gap-2">
                  <Button
                    variant="ghost"
                    size="sm"
                    :aria-label="`Edit ${user.email}`"
                    :data-user-edit="user.id"
                    @click="openEditDialog(user)"
                  >
                    Edit
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    :aria-label="`Reset kata sandi ${user.email}`"
                    :data-user-reset-password="user.id"
                    @click="openResetDialog(user)"
                  >
                    Reset Kata Sandi
                  </Button>
                </div>
              </td>
            </tr>
            <tr v-if="users.length === 0">
              <td colspan="6" class="py-8 text-center text-text-muted">
                Belum ada pengguna terdaftar.
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <div class="flex items-center justify-between gap-4 border-t border-frame-border px-4 py-3 text-sm text-text-muted">
        <p>Halaman {{ page }} dari {{ totalPages }} ({{ total }} pengguna)</p>
        <div class="flex gap-2">
          <Button variant="outline" size="sm" :disabled="page <= 1 || loading" @click="changePage(page - 1)">Sebelumnya</Button>
          <Button variant="outline" size="sm" :disabled="page >= totalPages || loading" @click="changePage(page + 1)">Berikutnya</Button>
        </div>
      </div>
    </div>

    <!-- Create/Edit User Dialog -->
    <Dialog
      v-model:open="isUserDialogOpen"
      :show-close-button="!saving"
      :disabled="saving"
      content-class="max-w-lg"
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{{ editingUser ? 'Edit Pengguna' : 'Tambah Pengguna Baru' }}</DialogTitle>
          <DialogDescription>
            {{ editingUser
              ? 'Ubah nama, peran, atau status akun. Tidak ada hapus permanen: nonaktifkan akun bila tidak dipakai lagi.'
              : 'Akun baru langsung aktif dan bisa dipakai masuk.' }}
          </DialogDescription>
        </DialogHeader>
        <form class="space-y-4" @submit.prevent="saveUser">
          <div class="space-y-2">
            <Label for="user-email">Email</Label>
            <Input
              id="user-email"
              v-model="form.email"
              type="email"
              required
              :maxlength="100"
              :disabled="Boolean(editingUser)"
              placeholder="nama@contoh.id"
              class="input"
            />
          </div>
          <div class="space-y-2">
            <Label for="user-full-name">Nama Lengkap</Label>
            <Input
              id="user-full-name"
              v-model="form.full_name"
              required
              :maxlength="100"
              placeholder="Nama lengkap"
              class="input"
            />
          </div>
          <div v-if="!editingUser" class="space-y-2">
            <Label for="user-password">Kata Sandi</Label>
            <Input
              id="user-password"
              v-model="form.password"
              type="password"
              required
              minlength="8"
              autocomplete="new-password"
              placeholder="Minimal 8 karakter"
              class="input"
            />
          </div>
          <div class="space-y-2">
            <Label for="user-role">Peran</Label>
            <select id="user-role" v-model="form.role" required class="input" aria-describedby="user-role-help">
              <option value="admin">Admin</option>
              <option value="operator">Operator</option>
              <option value="viewer">Viewer</option>
            </select>
            <p id="user-role-help" class="text-xs text-text-muted">
              Admin mengelola pengguna dan API key; Operator menjalankan pengukuran; Viewer hanya membaca hasil.
            </p>
          </div>
          <div v-if="editingUser" class="flex items-center gap-2">
            <input
              id="user-is-active"
              v-model="form.is_active"
              type="checkbox"
              :disabled="isEditingSelf"
              class="h-4 w-4"
            />
            <Label for="user-is-active">Akun aktif</Label>
            <p v-if="isEditingSelf" class="text-xs text-text-muted">Akun sendiri tidak dapat dinonaktifkan.</p>
          </div>

          <div v-if="saveError" class="error-state" role="alert">
            <AlertCircle class="w-5 h-5" aria-hidden="true" />
            <p class="font-medium text-text">Gagal menyimpan pengguna</p>
            <p class="text-sm text-text-muted">{{ saveError }}</p>
          </div>

          <DialogFooter>
            <Button type="button" variant="secondary" :disabled="saving" @click="isUserDialogOpen = false">Batal</Button>
            <Button type="submit" :disabled="saving" :aria-busy="saving" variant="primary">
              {{ saving ? 'Menyimpan...' : (editingUser ? 'Simpan Perubahan' : 'Tambah Pengguna') }}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>

    <!-- Reset Password Dialog -->
    <Dialog
      v-model:open="isResetDialogOpen"
      :show-close-button="!resetting"
      :disabled="resetting"
      content-class="max-w-md"
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Reset Kata Sandi</DialogTitle>
          <DialogDescription>
            Atur kata sandi baru untuk {{ resettingUser?.email }}. Semua sesi pengguna itu akan keluar (refresh token dicabut).
          </DialogDescription>
        </DialogHeader>
        <form class="space-y-4" @submit.prevent="saveResetPassword">
          <div class="space-y-2">
            <Label for="reset-password">Kata Sandi Baru</Label>
            <Input
              id="reset-password"
              v-model="resetForm.new_password"
              type="password"
              required
              minlength="8"
              autocomplete="new-password"
              placeholder="Minimal 8 karakter"
              class="input"
            />
          </div>
          <div class="space-y-2">
            <Label for="reset-password-confirm">Ulangi Kata Sandi Baru</Label>
            <Input
              id="reset-password-confirm"
              v-model="resetForm.confirm_password"
              type="password"
              required
              minlength="8"
              autocomplete="new-password"
              placeholder="Ketik ulang kata sandi baru"
              class="input"
            />
          </div>
          <div v-if="resetError" class="error-state" role="alert">
            <AlertCircle class="w-5 h-5" aria-hidden="true" />
            <p class="font-medium text-text">Gagal mereset kata sandi</p>
            <p class="text-sm text-text-muted">{{ resetError }}</p>
          </div>
          <DialogFooter>
            <Button type="button" variant="secondary" :disabled="resetting" @click="isResetDialogOpen = false">Batal</Button>
            <Button type="submit" :disabled="resetting" :aria-busy="resetting" variant="primary">
              {{ resetting ? 'Mereset...' : 'Reset Kata Sandi' }}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useToast } from '@/composables/useToast'
import { useConnectionScope } from '@/composables/useConnectionScope'
import { ROLE_LABELS, useAuthStore } from '@/stores/auth'
import type { UserRole } from '@/stores/auth'
import type { AdminUser } from '@/types'
import { createUser, listUsers, resetUserPassword, updateUser } from '@/services/users'
import { AlertCircle, Users } from '@lucide/vue'

// UI Components
import { Button, Input, Label, Badge, Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui'

const toast = useToast()
const authStore = useAuthStore()
const { isActive } = useConnectionScope()

const users = ref<AdminUser[]>([])
const total = ref(0)
const page = ref(1)
const pageSize = 20
const totalPages = ref(1)
const loading = ref(false)
const loadError = ref('')

const isUserDialogOpen = ref(false)
const editingUser = ref<AdminUser | null>(null)
const form = ref({ email: '', full_name: '', password: '', role: 'viewer' as UserRole, is_active: true })
const saving = ref(false)
const saveError = ref('')

const isResetDialogOpen = ref(false)
const resettingUser = ref<AdminUser | null>(null)
const resetForm = ref({ new_password: '', confirm_password: '' })
const resetting = ref(false)
const resetError = ref('')

const isEditingSelf = computed(() => editingUser.value !== null && editingUser.value.id === authStore.user?.id)

function roleLabel(role: UserRole): string {
  return ROLE_LABELS[role]
}

function roleBadgeClass(role: UserRole): string {
  if (role === 'admin') return 'badge-positive'
  if (role === 'operator') return 'badge-warning'
  return 'badge-neutral'
}

function formatDateTime(value: string | null): string {
  if (!value) return '-'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '-'
  return date.toLocaleString('id-ID', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

function errorMessage(error: unknown): string {
  if (error && typeof error === 'object' && 'message' in error && typeof error.message === 'string')
    return error.message
  return 'Permintaan gagal. Coba kembali.'
}

async function fetchUsers() {
  if (loading.value) return
  loading.value = true
  loadError.value = ''
  try {
    const result = await listUsers(page.value, pageSize)
    if (!isActive()) return
    users.value = result.items
    total.value = result.total
    totalPages.value = Math.max(1, result.total_pages)
  } catch (error: unknown) {
    if (!isActive()) return
    loadError.value = errorMessage(error)
  } finally {
    loading.value = false
  }
}

async function changePage(next: number) {
  page.value = next
  await fetchUsers()
}

function openCreateDialog() {
  editingUser.value = null
  form.value = { email: '', full_name: '', password: '', role: 'viewer', is_active: true }
  saveError.value = ''
  isUserDialogOpen.value = true
}

function openEditDialog(user: AdminUser) {
  editingUser.value = user
  form.value = { email: user.email, full_name: user.full_name, password: '', role: user.role, is_active: user.is_active }
  saveError.value = ''
  isUserDialogOpen.value = true
}

async function saveUser() {
  if (saving.value) return
  saving.value = true
  saveError.value = ''
  try {
    if (editingUser.value) {
      const updated = await updateUser(editingUser.value.id, {
        full_name: form.value.full_name,
        role: form.value.role,
        is_active: form.value.is_active,
      })
      if (!isActive()) return
      users.value = users.value.map((item) => (item.id === updated.id ? updated : item))
      toast.success('Pengguna diperbarui', { description: updated.email })
    } else {
      const created = await createUser({
        email: form.value.email,
        full_name: form.value.full_name,
        password: form.value.password,
        role: form.value.role,
      })
      if (!isActive()) return
      toast.success('Pengguna dibuat', { description: created.email })
      page.value = 1
      await fetchUsers()
    }
    isUserDialogOpen.value = false
  } catch (error: unknown) {
    if (!isActive()) return
    saveError.value = errorMessage(error)
  } finally {
    saving.value = false
  }
}

function openResetDialog(user: AdminUser) {
  resettingUser.value = user
  resetForm.value = { new_password: '', confirm_password: '' }
  resetError.value = ''
  isResetDialogOpen.value = true
}

async function saveResetPassword() {
  if (resetting.value || !resettingUser.value) return
  if (resetForm.value.new_password !== resetForm.value.confirm_password) {
    resetError.value = 'Kata sandi baru dan ulangannya tidak sama.'
    return
  }
  resetting.value = true
  resetError.value = ''
  try {
    await resetUserPassword(resettingUser.value.id, { new_password: resetForm.value.new_password })
    if (!isActive()) return
    toast.success('Kata sandi direset', { description: resettingUser.value.email })
    isResetDialogOpen.value = false
  } catch (error: unknown) {
    if (!isActive()) return
    resetError.value = errorMessage(error)
  } finally {
    resetting.value = false
  }
}

onMounted(() => {
  void fetchUsers()
})
</script>
