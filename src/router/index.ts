import Dashboard from '@/views/Dashboard/Index.vue'
import LandingPage from '@/views/LandingPage.vue'
import { useAuthStore } from '@/stores/auth'
import { createRouter, createWebHistory } from 'vue-router'

const routes = [
  {
    path: '/',
    name: 'LandingPage',
    component: LandingPage,
    meta: { public: true }
  },
  {
    path: '/login',
    name: 'Login',
    component: () => import('@/views/Login.vue'),
    meta: { public: true }
  },
  {
    path: '/public/cameras/:cameraId',
    name: 'PublicCameraView',
    component: () => import('@/views/Public/CameraView.vue'),
    meta: { public: true }
  },
  {
    path: '/dashboard',
    name: 'Dashboard',
    component: Dashboard,
    // This route will have child routes for different sections
    children: [
      {
        path: '',
        name: 'DashboardHome',
        component: () => import('@/views/Dashboard/Home.vue')
      },
      {
        path: 'cameras',
        name: 'Cameras',
        component: () => import('@/views/Dashboard/Cameras.vue')
      },
      {
        path: 'predictions',
        name: 'Predictions',
        component: () => import('@/views/Dashboard/Predictions.vue')
      },
      {
        path: 'cameras/:id/calibration',
        name: 'CameraCalibration',
        component: () => import('@/views/Dashboard/CalibrationUnified.vue'),
        meta: { requiresCamera: true }
      },
      {
        path: 'settings',
        name: 'Settings',
        component: () => import('@/views/Dashboard/Settings.vue')
      }
    ]
  },
  // Legacy section paths render the unified calibration workflow (camera via ?camera=).
  {
    path: '/dashboard/calibrations',
    name: 'Calibrations',
    component: () => import('@/views/Dashboard/CalibrationUnified.vue')
  },
  {
    path: '/dashboard/ground-references',
    name: 'GroundReferences',
    component: () => import('@/views/Dashboard/CalibrationUnified.vue')
  },
  {
    path: '/dashboard/depth-scales',
    name: 'DepthScales',
    component: () => import('@/views/Dashboard/CalibrationUnified.vue')
  }
]

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes,
})

// Fase 3 RBAC: semua rute /dashboard wajib login. Rute publik (landing,
// /login, tampilan kamera publik) bebas diakses. Tanpa access token, guard
// mencoba silent refresh sekali (bila refresh token tersimpan); gagal →
// redirect ke /login dengan tujuan awal agar kembali setelah login.
router.beforeEach(async (to) => {
  const auth = useAuthStore()
  if (to.meta.public) {
    if (to.name === 'Login' && auth.isAuthenticated) return { name: 'DashboardHome' }
    return true
  }
  if (auth.isAuthenticated) return true
  // refresh() no-op cepat bila tidak ada token tersimpan.
  const restored = await auth.refresh().catch(() => false)
  if (restored) return true
  return { name: 'Login', query: { redirect: to.fullPath } }
})

export default router
