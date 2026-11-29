<template>
  <div class="space-y-6">
    <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
      <h1 class="text-2xl font-bold text-text">API Keys</h1>
      <Button variant="primary" @click="openCreateDialog" data-api-key-create>
        <KeyRound class="w-4 h-4" aria-hidden="true" />
        Buat API Key
      </Button>
    </div>

    <!-- Plain key sekali tampil: hanya ada di memori halaman ini. -->
    <div v-if="createdKey" class="card border-warning-border bg-warning-bg/50" role="alert">
      <div class="flex items-start gap-3">
        <KeyRound class="w-5 h-5 text-warning flex-shrink-0 mt-0.5" aria-hidden="true" />
        <div class="flex-1 space-y-2">
          <p class="font-medium text-text">Salin API key ini sekarang</p>
          <p class="text-sm text-text-muted">
            Key untuk "{{ createdKey.name }}" hanya ditampilkan sekali ini. Setelah halaman ditutup atau dimuat ulang,
            key tidak bisa dilihat lagi — buat key baru bila hilang.
          </p>
          <div class="flex flex-col gap-2 min-[480px]:flex-row">
            <code class="flex-1 break-all rounded bg-frame px-3 py-2 font-mono text-sm text-text" data-created-api-key>{{ createdKey.api_key }}</code>
            <Button variant="secondary" size="sm" @click="copyCreatedKey">
              {{ copied ? 'Disalin' : 'Salin' }}
            </Button>
          </div>
        </div>
        <Button variant="ghost" size="sm" @click="dismissCreatedKey" aria-label="Tutup peringatan key">
          Saya sudah menyalinnya
        </Button>
      </div>
    </div>

    <div v-if="loading" class="loading-state" role="status" aria-label="Memuat daftar API key">
      <div class="spinner" aria-hidden="true" />
      Memuat data API key...
    </div>

    <div v-else-if="loadError" class="error-state" role="alert">
      <AlertCircle class="w-6 h-6" aria-hidden="true" />
      <p class="error-state-title">Gagal memuat data API key</p>
      <p class="error-state-description">{{ loadError }}</p>
      <Button variant="outline" @click="fetchApiKeys" class="btn-sm">Coba Lagi</Button>
    </div>

    <div v-else class="card overflow-hidden">
      <div class="table-container">
        <table class="table" aria-label="Daftar API key">
          <thead>
            <tr>
              <th scope="col">Nama</th>
              <th scope="col">Scope</th>
              <th scope="col">Kamera</th>
              <th scope="col">Status</th>
              <th scope="col">Kedaluwarsa</th>
              <th scope="col">Terakhir Dipakai</th>
              <th scope="col">Aksi</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="keyItem in keys" :key="keyItem.id">
              <td class="min-w-[160px] max-w-[240px]">
                <div class="font-medium text-text truncate">{{ keyItem.name }}</div>
                <div class="font-mono text-xs text-text-muted truncate">{{ keyItem.id }}</div>
              </td>
              <td class="max-w-[260px]">
                <div class="flex flex-wrap gap-1">
                  <Badge v-for="scope in keyItem.scopes" :key="scope" class="badge-neutral">{{ scope }}</Badge>
                </div>
              </td>
              <td class="font-mono text-xs text-text-muted">{{ shortId(keyItem.camera_id) }}</td>
              <td>
                <Badge :class="keyItem.is_active ? 'badge-positive' : 'badge-neutral'">
                  {{ keyItem.is_active ? 'Aktif' : 'Dicabut' }}
                </Badge>
              </td>
              <td class="text-text-muted">{{ formatDateTime(keyItem.expires_at) }}</td>
              <td class="text-text-muted">{{ formatDateTime(keyItem.last_used_at) }}</td>
              <td>
                <div class="flex flex-wrap gap-2">
                  <Button
                    variant="ghost"
                    size="sm"
                    :aria-label="`Edit ${keyItem.name}`"
                    :data-api-key-edit="keyItem.id"
                    @click="openEditDialog(keyItem)"
                  >
                    Edit
                  </Button>
                  <Button
                    v-if="keyItem.is_active"
                    variant="ghost"
                    size="sm"
                    class="text-destructive hover:text-destructive"
                    :aria-label="`Cabut ${keyItem.name}`"
                    :data-api-key-revoke="keyItem.id"
                    @click="openRevokeDialog(keyItem)"
                  >
                    Cabut
                  </Button>
                </div>
              </td>
            </tr>
            <tr v-if="keys.length === 0">
              <td colspan="7" class="py-8 text-center text-text-muted">
                Belum ada API key. Klik "Buat API Key" untuk membuat key mesin.
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <div class="flex items-center justify-between gap-4 border-t border-frame-border px-4 py-3 text-sm text-text-muted">
        <p>Halaman {{ page }} dari {{ totalPages }} ({{ total }} key)</p>
        <div class="flex gap-2">
          <Button variant="outline" size="sm" :disabled="page <= 1 || loading" @click="changePage(page - 1)">Sebelumnya</Button>
          <Button variant="outline" size="sm" :disabled="page >= totalPages || loading" @click="changePage(page + 1)">Berikutnya</Button>
        </div>
      </div>
    </div>

    <!-- Create/Edit API Key Dialog -->
    <Dialog
      v-model:open="isKeyDialogOpen"
      :show-close-button="!saving"
      :disabled="saving"
      content-class="max-w-lg"
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{{ editingKey ? 'Edit API Key' : 'Buat API Key Baru' }}</DialogTitle>
          <DialogDescription>
            {{ editingKey
              ? 'Ubah nama, scope, kamera, atau status key.'
              : 'Key dipakai mesin/integrasi lewat header X-API-Key. Plain key hanya ditampilkan sekali setelah dibuat.' }}
          </DialogDescription>
        </DialogHeader>
        <form class="space-y-4" @submit.prevent="saveKey">
          <div class="space-y-2">
            <Label for="api-key-name">Nama</Label>
            <Input
              id="api-key-name"
              v-model="form.name"
              required
              :maxlength="100"
              placeholder="cth. Integrasi gudang"
              class="input"
            />
          </div>

          <fieldset class="space-y-2">
            <legend class="text-sm font-medium text-text">Scope</legend>
            <p class="text-xs text-text-muted">Pilih minimal satu scope. Scope menentukan operasi yang boleh dilakukan key ini.</p>
            <div v-for="group in scopeGroups" :key="group.resource" class="space-y-1">
              <p class="text-xs font-medium text-text-muted">{{ group.resource }}</p>
              <div class="flex flex-wrap gap-x-4 gap-y-1">
                <label v-for="scope in group.scopes" :key="scope" class="flex items-center gap-1.5 text-sm text-text">
                  <input v-model="form.scopes" type="checkbox" :value="scope" class="h-4 w-4" />
                  <code class="font-mono text-xs">{{ scope }}</code>
                </label>
              </div>
            </div>
          </fieldset>

          <div class="space-y-2">
            <Label for="api-key-camera">ID Kamera (opsional)</Label>
            <Input
              id="api-key-camera"
              v-model="form.camera_id"
              :spellcheck="false"
              placeholder="UUID kamera — kosong berarti semua kamera"
              class="input font-mono text-xs"
              aria-describedby="api-key-camera-help"
            />
            <p id="api-key-camera-help" class="text-xs text-text-muted">
              Bila diisi, key hanya bisa mengakses kamera itu. Kamera harus sudah ada.
            </p>
          </div>

          <div class="space-y-2">
            <Label for="api-key-expires">Kedaluwarsa (opsional)</Label>
            <input
              id="api-key-expires"
              v-model="form.expires_at"
              type="datetime-local"
              class="input"
            />
          </div>

          <div v-if="editingKey" class="flex items-center gap-2">
            <input id="api-key-is-active" v-model="form.is_active" type="checkbox" class="h-4 w-4" />
            <Label for="api-key-is-active">Key aktif</Label>
          </div>

          <div v-if="saveError" class="error-state" role="alert">
            <AlertCircle class="w-5 h-5" aria-hidden="true" />
            <p class="font-medium text-text">Gagal menyimpan API key</p>
            <p class="text-sm text-text-muted">{{ saveError }}</p>
          </div>

          <DialogFooter>
            <Button type="button" variant="secondary" :disabled="saving" @click="isKeyDialogOpen = false">Batal</Button>
            <Button type="submit" :disabled="saving" :aria-busy="saving" variant="primary">
              {{ saving ? 'Menyimpan...' : (editingKey ? 'Simpan Perubahan' : 'Buat API Key') }}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>

    <!-- Revoke API Key Dialog -->
    <Dialog
      v-model:open="isRevokeDialogOpen"
      role="alertdialog"
      :show-close-button="!revoking"
      :disabled="revoking"
      content-class="max-w-md"
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Cabut API Key?</DialogTitle>
          <DialogDescription class="break-words">
            Key "{{ revokingKey?.name }}" akan dinonaktifkan. Integrasi yang memakai key ini langsung berhenti.
            Key tidak dihapus permanen — bisa diaktifkan lagi lewat Edit.
          </DialogDescription>
        </DialogHeader>
        <div v-if="revokeError" class="error-state" role="alert">
          <AlertCircle class="w-5 h-5" aria-hidden="true" />
          <p class="font-medium text-text">Gagal mencabut key</p>
          <p class="text-sm text-text-muted">{{ revokeError }}</p>
        </div>
        <DialogFooter>
          <Button variant="secondary" :disabled="revoking" @click="isRevokeDialogOpen = false">Batal</Button>
          <Button variant="destructive" :disabled="revoking" :aria-busy="revoking" @click="revokeKey">
            {{ revoking ? 'Mencabut...' : 'Cabut Key' }}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useToast } from '@/composables/useToast'
import { useConnectionScope } from '@/composables/useConnectionScope'
import { KNOWN_SCOPES } from '@/types'
import type { ApiKeyCreateResponse, ApiKeyItem } from '@/types'
import { createApiKey, deleteApiKey, listApiKeys, updateApiKey } from '@/services/apiKeys'
import { AlertCircle, KeyRound } from '@lucide/vue'

// UI Components
import { Button, Input, Label, Badge, Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

const scopeGroups = (() => {
  const groups = new Map<string, string[]>()
  for (const scope of KNOWN_SCOPES) {
    const resource = scope.split(':')[0] ?? scope
    const list = groups.get(resource) ?? []
    list.push(scope)
    groups.set(resource, list)
  }
  return [...groups.entries()].map(([resource, scopes]) => ({ resource, scopes }))
})()

const toast = useToast()
const { isActive } = useConnectionScope()

const keys = ref<ApiKeyItem[]>([])
const total = ref(0)
const page = ref(1)
const pageSize = 20
const totalPages = ref(1)
const loading = ref(false)
const loadError = ref('')

const createdKey = ref<{ name: string; api_key: string } | null>(null)
const copied = ref(false)

const isKeyDialogOpen = ref(false)
const editingKey = ref<ApiKeyItem | null>(null)
const form = ref({ name: '', scopes: [] as string[], camera_id: '', expires_at: '', is_active: true })
const saving = ref(false)
const saveError = ref('')

const isRevokeDialogOpen = ref(false)
const revokingKey = ref<ApiKeyItem | null>(null)
const revoking = ref(false)
const revokeError = ref('')

function shortId(value: string | null): string {
  if (!value) return '-'
  return value.length > 13 ? `${value.slice(0, 8)}…` : value
}

function formatDateTime(value: string | null): string {
  if (!value) return '-'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '-'
  return date.toLocaleString('id-ID', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

function toDatetimeLocal(value: string | null): string {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function errorMessage(error: unknown): string {
  if (error && typeof error === 'object' && 'message' in error && typeof error.message === 'string')
    return error.message
  return 'Permintaan gagal. Coba kembali.'
}

async function fetchApiKeys() {
  if (loading.value) return
  loading.value = true
  loadError.value = ''
  try {
    const result = await listApiKeys(page.value, pageSize)
    if (!isActive()) return
    keys.value = result.items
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
  await fetchApiKeys()
}

function openCreateDialog() {
  editingKey.value = null
  form.value = { name: '', scopes: [], camera_id: '', expires_at: '', is_active: true }
  saveError.value = ''
  isKeyDialogOpen.value = true
}

function openEditDialog(keyItem: ApiKeyItem) {
  editingKey.value = keyItem
  form.value = {
    name: keyItem.name,
    scopes: [...keyItem.scopes],
    camera_id: keyItem.camera_id ?? '',
    expires_at: toDatetimeLocal(keyItem.expires_at),
    is_active: keyItem.is_active,
  }
  saveError.value = ''
  isKeyDialogOpen.value = true
}

function validateForm(): string | null {
  if (form.value.scopes.length === 0) return 'Pilih minimal satu scope.'
  if (form.value.camera_id.trim() !== '' && !UUID_RE.test(form.value.camera_id.trim())) {
    return 'ID kamera harus berupa UUID yang valid.'
  }
  return null
}

async function saveKey() {
  if (saving.value) return
  const validationError = validateForm()
  if (validationError) {
    saveError.value = validationError
    return
  }
  saving.value = true
  saveError.value = ''
  const cameraId = form.value.camera_id.trim() || null
  const expiresAt = form.value.expires_at ? new Date(form.value.expires_at).toISOString() : null
  try {
    if (editingKey.value) {
      const updated = await updateApiKey(editingKey.value.id, {
        name: form.value.name,
        scopes: form.value.scopes,
        camera_id: cameraId,
        is_active: form.value.is_active,
        expires_at: expiresAt,
      })
      if (!isActive()) return
      keys.value = keys.value.map((item) => (item.id === updated.id ? updated : item))
      toast.success('API key diperbarui', { description: updated.name })
      isKeyDialogOpen.value = false
    } else {
      const created: ApiKeyCreateResponse = await createApiKey({
        name: form.value.name,
        scopes: form.value.scopes,
        camera_id: cameraId,
        expires_at: expiresAt,
      })
      if (!isActive()) return
      createdKey.value = { name: created.name, api_key: created.api_key }
      copied.value = false
      toast.success('API key dibuat', { description: 'Salin key di atas — key hanya ditampilkan sekali.' })
      isKeyDialogOpen.value = false
      page.value = 1
      await fetchApiKeys()
    }
  } catch (error: unknown) {
    if (!isActive()) return
    saveError.value = errorMessage(error)
  } finally {
    saving.value = false
  }
}

function openRevokeDialog(keyItem: ApiKeyItem) {
  revokingKey.value = keyItem
  revokeError.value = ''
  isRevokeDialogOpen.value = true
}

async function revokeKey() {
  if (revoking.value || !revokingKey.value) return
  revoking.value = true
  revokeError.value = ''
  try {
    await deleteApiKey(revokingKey.value.id)
    if (!isActive()) return
    const revoked = revokingKey.value
    keys.value = keys.value.map((item) => (item.id === revoked.id ? { ...item, is_active: false } : item))
    toast.success('API key dicabut', { description: revoked.name })
    isRevokeDialogOpen.value = false
  } catch (error: unknown) {
    if (!isActive()) return
    revokeError.value = errorMessage(error)
  } finally {
    revoking.value = false
  }
}

async function copyCreatedKey() {
  if (!createdKey.value) return
  try {
    await navigator.clipboard.writeText(createdKey.value.api_key)
    copied.value = true
  } catch {
    toast.error('Gagal menyalin otomatis', { description: 'Salin key secara manual dari kotak di atas.' })
  }
}

function dismissCreatedKey() {
  createdKey.value = null
  copied.value = false
}

onMounted(() => {
  void fetchApiKeys()
})
</script>
