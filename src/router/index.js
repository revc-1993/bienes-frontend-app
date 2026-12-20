import { createRouter, createWebHistory } from 'vue-router'
import { useAuthStore } from '../stores/auth'

import LoginView from '../views/LoginView.vue'
import DashboardLayout from '../layouts/DashboardLayout.vue'
import DashboardView from '../views/DashboardView.vue'
import AssetsView from '../views/AssetsView.vue'
import TransactionsView from '../views/TransactionsView.vue'
import EsbyeView from '../views/EsbyeView.vue'
import ReportsView from '../views/ReportsView.vue'
import CatalogsView from '../views/CatalogsView.vue'
import UsersAdminView from '../views/UsersAdminView.vue'
import SettingsView from '../views/SettingsView.vue'

const routes = [
  { path: '/login', name: 'login', component: LoginView, meta: { guest: true } },
  {
    path: '/activate-account',
    name: 'activate-account',
    component: () => import('../views/ActivateAccountView.vue'),
    meta: { guest: true },
  },
  {
    path: '/forgot-password',
    name: 'forgot-password',
    component: () => import('../views/ForgotPasswordView.vue'),
    meta: { guest: true },
  },
  {
    path: '/reset-password',
    name: 'reset-password',
    component: () => import('../views/ResetPasswordView.vue'),
    meta: { guest: true },
  },
  {
    path: '/',
    component: DashboardLayout,
    meta: { requiresAuth: true },
    children: [
      { path: '', redirect: '/dashboard' },
      { path: 'dashboard', name: 'dashboard', component: DashboardView },
      { path: 'assets', name: 'assets', component: AssetsView },
      { path: 'transactions', name: 'transactions', component: TransactionsView },
      {
        path: 'transactions/new',
        name: 'transactions.new',
        component: () => import('../views/TransactionCreateView.vue'),
      },
      { path: 'esbye', name: 'esbye', component: EsbyeView },
      { path: 'reports', name: 'reports', component: ReportsView },
      {
        path: 'catalogs/:section?',
        name: 'catalogs',
        component: CatalogsView,
        meta: { roles: ['admin', 'root'] },
      },
      {
        path: 'admin/users',
        name: 'admin-users',
        component: UsersAdminView,
        meta: { roles: ['admin', 'root'] },
      },
      {
        path: 'admin/settings',
        name: 'admin-settings',
        component: SettingsView,
        meta: { roles: ['admin', 'root'] },
      },
    ],
  },
]

const router = createRouter({
  history: createWebHistory(),
  routes,
})

router.beforeEach((to) => {
  const auth = useAuthStore()

  if (to.meta.requiresAuth && !auth.isAuthenticated) {
    return { name: 'login' }
  }
  if (to.meta.guest && auth.isAuthenticated) {
    return { name: 'dashboard' }
  }
  if (to.meta.roles && !to.meta.roles.includes(auth.userRole)) {
    return { name: 'dashboard' }
  }
})

export default router