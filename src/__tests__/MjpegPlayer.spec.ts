import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import MjpegPlayer from '@/components/media/MjpegPlayer.vue'

describe('MJPEG player', () => {
  it('uses the public MJPEG endpoint and reports connection states', async () => {
    const cameraId = '123e4567-e89b-12d3-a456-426614174000'
    const wrapper = mount(MjpegPlayer, {
      props: { cameraId },
      global: { stubs: { Button: { template: '<button><slot /></button>' } } },
    })

    expect(wrapper.get('img').attributes('src')).toContain(
      `/api/v1/public/cameras/${cameraId}/stream.mjpeg?retry=0`,
    )
    await wrapper.get('img').trigger('load')
    expect(wrapper.find('[role="status"]').exists()).toBe(false)
    expect(wrapper.emitted('frameLoaded')).toHaveLength(1)

    await wrapper.get('img').trigger('error')
    expect(wrapper.get('[role="alert"]').text()).toContain('kapasitas penonton penuh')
    await wrapper.get('button').trigger('click')
    expect(wrapper.get('img').attributes('src')).toContain('?retry=1')
    expect(wrapper.find('[role="status"]').exists()).toBe(true)
  })
})
