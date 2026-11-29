import Dashboard from '@/views/Dashboard/Index.vue'
import LandingPage from '@/views/LandingPage.vue'
import { useAuthStore } from '@/stores/auth'
import { createRouter, createWebHistory } from 'vue-router'
import type { RouteLocationNormalized } from 'vue-router'
import { toast } from 'vue-sonner'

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
        path: 'users',
        name: 'Users',
        component: () => import('@/views/Dashboard/Users.vue'),
        meta: { roles: ['admin'] }
      },
      {
        path: 'api-keys',
        name: 'ApiKeys',
        component: () => import('@/views/Dashboard/ApiKeys.vue'),
        meta: { roles: ['admin'] }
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
// Fase 4 RBAC: rute dengan meta.roles hanya untuk peran tersebut; peran lain
// diarahkan ke Dashboard dengan pesan. Penegakan sebenarnya di backend.
router.beforeEach(async (to) => {
  const auth = useAuthStore()
  if (to.meta.public) {
    if (to.name === 'Login' && auth.isAuthenticated) return { name: 'DashboardHome' }
    return true
  }
  if (auth.isAuthenticated) return checkRoles(to)
  // refresh() no-op cepat bila tidak ada token tersimpan.
  const restored = await auth.refresh().catch(() => false)
  if (restored) return checkRoles(to)
  return { name: 'Login', query: { redirect: to.fullPath } }
})

function checkRoles(to: RouteLocationNormalized): boolean | { name: string } {
  const auth = useAuthStore()
  const roles = to.meta.roles as string[] | undefined
  if (roles && auth.role && !roles.includes(auth.role)) {
    toast.error('Halaman ini hanya untuk Admin.')
    return { name: 'DashboardHome' }
  }
  return true
}

export default router
