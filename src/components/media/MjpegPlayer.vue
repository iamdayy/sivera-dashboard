<script setup lang="ts">
import { computed, ref, shallowRef } from 'vue'
import Button from '@/components/ui/Button.vue'

interface Props {
  cameraId: string
}

const props = defineProps<Props>()
const emit = defineEmits<{
  frameLoaded: []
}>()

const imageRef = shallowRef<HTMLImageElement | null>(null)
const status = ref<'connecting' | 'online' | 'offline'>('connecting')
const retryCount = ref(0)
const apiBase = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '')

const streamUrl = computed(
  () => `${apiBase}/api/v1/public/cameras/${props.cameraId}/stream.mjpeg?retry=${retryCount.value}`,
)

function handleLoad() {
  status.value = 'online'
  emit('frameLoaded')
}

function handleError() {
  status.value = 'offline'
}

function reconnect() {
  status.value = 'connecting'
  retryCount.value += 1
}

defineExpose({ imageRef })
</script>

<template>
  <div class="relative h-full w-full overflow-hidden bg-gray-900">
    <img
      ref="imageRef"
      :src="streamUrl"
      alt="Live camera stream"
      class="h-full w-full object-contain"
      @load="handleLoad"
      @error="handleError"
    />

    <div
      v-if="status === 'connecting'"
      class="absolute inset-0 flex items-center justify-center bg-gray-900/70 text-white"
      role="status"
    >
      <p>Menghubungkan ke kamera...</p>
    </div>

    <div
      v-else-if="status === 'offline'"
      class="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-gray-900/80 p-4 text-white"
      role="alert"
    >
      <p>Stream kamera tidak tersedia atau kapasitas penonton penuh.</p>
      <Button variant="primary" @click="reconnect">Coba lagi</Button>
    </div>
  </div>
</template>
