<script setup>
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuthStore } from '../stores/auth'

const auth = useAuthStore()
const route = useRoute()
const router = useRouter()

const sidebarOpen = ref(true)
const reportsOpen = ref(true)
const adminOpen = ref(true)

const isAdmin = computed(() => ['admin', 'root'].includes(auth.userRole))

const initials = computed(() => {
  const name = auth.userName || 'U'
  return name.split(' ').map((p) => p[0]).slice(0, 2).join('').toUpperCase()
})

const logout = async () => {
  await auth.logout?.()
  router.push('/login')
}
</script>

<template>
  <div class="min-h-screen flex bg-slate-100 text-slate-800">
    <aside
      v-if="sidebarOpen"
      class="w-64 shrink-0 bg-[#0f172a] text-slate-300 flex flex-col border-r border-slate-800"
    >
      <div class="h-16 px-5 flex items-center gap-2.5 border-b border-slate-800">
        <div class="w-7 h-7 rounded bg-indigo-600 text-white flex items-center justify-center font-bold text-xs">
          SB
        </div>
        <span class="font-bold tracking-wide text-white text-sm">
          SISTEMA DE BIENES<span class="text-indigo-400"></span>
        </span>
      </div>

      <nav class="flex-1 overflow-y-auto px-3 py-4 space-y-5 text-xs">
        <router-link
          to="/dashboard"
          class="flex items-center gap-2.5 px-3 py-2.5 rounded-lg font-medium"
          :class="route.path === '/dashboard' ? 'bg-slate-800 text-white' : 'hover:bg-slate-800/60'"
        >
          Inicio
        </router-link>

        <div>
          <div class="px-3 mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            Operaciones
          </div>
          <div class="space-y-1">
            <router-link to="/assets" class="block px-3 py-2 rounded-lg hover:bg-slate-800/60" active-class="bg-slate-800 text-white">
              Activos Fijos
            </router-link>
            <router-link to="/transactions" class="block px-3 py-2 rounded-lg hover:bg-slate-800/60" active-class="bg-slate-800 text-white">
              Transacciones
            </router-link>
            <router-link to="/esbye" class="block px-3 py-2 rounded-lg hover:bg-slate-800/60" active-class="bg-slate-800 text-white">
              Regularización ESBYE
            </router-link>
          </div>
        </div>

        <div v-if="isAdmin">
          <div class="px-3 mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            Catálogos
          </div>
          <div class="space-y-1">
            <router-link to="/catalogs/locations" class="block px-3 py-2 rounded-lg hover:bg-slate-800/60" active-class="bg-slate-800 text-white">
              EOD / Áreas / Deptos
            </router-link>
            <router-link to="/catalogs/employees" class="block px-3 py-2 rounded-lg hover:bg-slate-800/60" active-class="bg-slate-800 text-white">
              Personal
            </router-link>
            <router-link to="/catalogs/categories" class="block px-3 py-2 rounded-lg hover:bg-slate-800/60" active-class="bg-slate-800 text-white">
              Categorías
            </router-link>
            <router-link to="/catalogs/statuses" class="block px-3 py-2 rounded-lg hover:bg-slate-800/60" active-class="bg-slate-800 text-white">
              Estados
            </router-link>
          </div>
        </div>

        <div>
          <button
            @click="reportsOpen = !reportsOpen"
            class="w-full flex items-center justify-between px-3 py-2 rounded-lg hover:bg-slate-800/60"
          >
            <span>Reportes</span>
            <span>{{ reportsOpen ? '▾' : '▸' }}</span>
          </button>
          <div v-if="reportsOpen" class="mt-1 pl-4 space-y-1">
            <router-link to="/reports" class="block px-3 py-1.5 rounded-lg hover:bg-slate-800/60" active-class="text-white font-medium">
              Inventario y Actas
            </router-link>
          </div>
        </div>

        <div v-if="isAdmin">
          <button
            @click="adminOpen = !adminOpen"
            class="w-full flex items-center justify-between px-3 py-2 rounded-lg hover:bg-slate-800/60"
          >
            <span>Administración</span>
            <span>{{ adminOpen ? '▾' : '▸' }}</span>
          </button>
          <div v-if="adminOpen" class="mt-1 pl-4 space-y-1">
            <router-link to="/admin/users" class="block px-3 py-1.5 rounded-lg hover:bg-slate-800/60" active-class="text-white font-medium">
              Usuarios
            </router-link>
            <router-link to="/admin/settings" class="block px-3 py-1.5 rounded-lg hover:bg-slate-800/60" active-class="text-white font-medium">
              Ajustes
            </router-link>
          </div>
        </div>
      </nav>

      <div class="p-3 border-t border-slate-800">
        <button
          @click="logout"
          class="w-full text-left px-3 py-2 rounded-lg text-xs text-slate-400 hover:bg-slate-800 hover:text-white"
        >
          Cerrar sesión
        </button>
      </div>
    </aside>

    <div class="flex-1 flex flex-col min-w-0">
      <header class="h-16 bg-white border-b border-slate-200 px-6 flex items-center justify-between">
        <button
          @click="sidebarOpen = !sidebarOpen"
          class="p-2 rounded-lg text-slate-600 hover:bg-slate-100"
          aria-label="Alternar menú"
        >
          ☰
        </button>

        <div class="flex items-center gap-3">
          <div class="text-right leading-tight">
            <div class="text-xs font-semibold text-slate-800">{{ auth.userName }}</div>
            <div class="text-[10px] uppercase text-slate-500">{{ auth.userRole }}</div>
          </div>
          <div class="w-9 h-9 rounded-full bg-indigo-600 text-white text-xs font-semibold flex items-center justify-center">
            {{ initials }}
          </div>
        </div>
      </header>

      <main class="flex-1 p-6">
        <router-view />
      </main>
    </div>
  </div>
</template>