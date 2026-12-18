<script setup>
import { useRouter, useRoute } from 'vue-router'
import { useAuthStore } from '../stores/auth'
import { LayoutDashboard, ArrowLeftRight, CheckCircle2, LogOut } from 'lucide-vue-next'

const auth = useAuthStore()
const router = useRouter()
const route = useRoute()

const menu = [
  { name: 'Dashboard', to: '/dashboard', icon: LayoutDashboard },
  { name: 'Transacciones', to: '/transactions', icon: ArrowLeftRight },
  { name: 'Regularización ESBYE', to: '/esbye', icon: CheckCircle2 },
]

const handleLogout = () => {
  auth.logout()
  router.push('/login')
}
</script>

<template>
  <div class="min-h-screen flex bg-slate-100 text-slate-800">
    <!-- Sidebar -->
    <aside class="w-64 bg-slate-900 text-slate-100 flex flex-col">
      <div class="h-16 flex items-center px-6 border-b border-slate-800">
        <span class="text-lg font-bold tracking-wide text-white">Rackflash-lite</span>
      </div>

      <nav class="flex-1 p-4 space-y-1">
        <router-link
          v-for="item in menu"
          :key="item.to"
          :to="item.to"
          class="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition"
          :class="route.path === item.to
            ? 'bg-indigo-600 text-white'
            : 'text-slate-300 hover:bg-slate-800 hover:text-white'"
        >
          <component :is="item.icon" class="w-4 h-4" />
          <span>{{ item.name }}</span>
        </router-link>
      </nav>

      <div class="p-4 border-t border-slate-800">
        <button
          @click="handleLogout"
          class="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-slate-300 hover:bg-slate-800 hover:text-white transition"
        >
          <LogOut class="w-4 h-4" />
          <span>Cerrar sesión</span>
        </button>
      </div>
    </aside>

    <!-- Main area -->
    <div class="flex-1 flex flex-col">
      <header class="h-16 bg-white border-b border-slate-200 flex items-center justify-between px-6">
        <h1 class="text-base font-semibold text-slate-700">Gestión de Bienes</h1>
        <div class="text-right">
          <div class="text-sm font-medium text-slate-900">{{ auth.userName }}</div>
          <div class="text-xs uppercase text-slate-500">{{ auth.userRole }}</div>
        </div>
      </header>

      <main class="flex-1 p-6">
        <router-view />
      </main>
    </div>
  </div>
</template>