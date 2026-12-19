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
  <div class="min-h-screen flex bg-slate-100 text-slate-800 antialiased">
    <aside
      v-if="sidebarOpen"
      class="w-64 shrink-0 bg-[#0f172a] text-slate-300 flex flex-col border-r border-slate-800"
    >
      <div class="h-16 px-5 flex items-center gap-2.5 border-b border-slate-800">
        <div class="w-8 h-8 rounded-lg bg-indigo-500/15 text-indigo-300 ring-1 ring-indigo-400/35 flex items-center justify-center font-extrabold text-xs tracking-tight">
          SB
        </div>
        <div class="min-w-0">
          <div class="font-bold tracking-wide text-white text-[13px] truncate">
            SISTEMA DE BIENES
          </div>
          <div class="text-[10px] text-slate-400 truncate">
            Activos Fijos · Inventarios
          </div>
        </div>
      </div>

      <nav class="flex-1 overflow-y-auto px-3 py-4 space-y-5 text-[13px] font-medium">
        <router-link
          to="/dashboard"
          class="flex items-center gap-2.5 px-3 py-2 rounded-lg transition-colors"
          :class="route.path === '/dashboard' ? 'bg-indigo-600/20 text-white font-semibold ring-1 ring-inset ring-indigo-500/40' : 'text-slate-300 hover:bg-slate-800/70 hover:text-white'"
        >
          <svg class="w-4 h-4 shrink-0 text-indigo-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75">
            <path stroke-linecap="round" stroke-linejoin="round" d="M3 10.5L12 3l9 7.5V20a1 1 0 01-1 1h-5v-6H9v6H4a1 1 0 01-1-1v-9.5z" />
          </svg>
          <span>Inicio</span>
        </router-link>

        <div>
          <div class="px-3 mb-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-500">
            Operaciones
          </div>
          <div class="space-y-1">
            <router-link
              to="/assets"
              class="flex items-center gap-2.5 px-3 py-2 rounded-lg transition-colors hover:bg-slate-800/70 hover:text-white"
              active-class="bg-slate-800 text-white font-semibold"
            >
              <svg class="w-4 h-4 shrink-0 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75">
                <path stroke-linecap="round" stroke-linejoin="round" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
              </svg>
              <span>Activos Fijos</span>
            </router-link>
            <router-link
              to="/transactions"
              class="flex items-center gap-2.5 px-3 py-2 rounded-lg transition-colors hover:bg-slate-800/70 hover:text-white"
              active-class="bg-slate-800 text-white font-semibold"
            >
              <svg class="w-4 h-4 shrink-0 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75">
                <path stroke-linecap="round" stroke-linejoin="round" d="M7.5 21L3 16.5m0 0L7.5 12M3 16.5h13.5m0-13.5L21 7.5m0 0L16.5 12M21 7.5H7.5" />
              </svg>
              <span>Transacciones</span>
            </router-link>
            <router-link
              to="/esbye"
              class="flex items-center gap-2.5 px-3 py-2 rounded-lg transition-colors hover:bg-slate-800/70 hover:text-white"
              active-class="bg-slate-800 text-white font-semibold"
            >
              <svg class="w-4 h-4 shrink-0 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75">
                <path stroke-linecap="round" stroke-linejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <span>Regularización ESBYE</span>
            </router-link>
          </div>
        </div>

        <div v-if="isAdmin">
          <div class="px-3 mb-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-500">
            Catálogos
          </div>
          <div class="space-y-1">
            <router-link
              to="/catalogs/locations"
              class="flex items-center gap-2.5 px-3 py-2 rounded-lg transition-colors hover:bg-slate-800/70 hover:text-white"
              active-class="bg-slate-800 text-white font-semibold"
            >
              <svg class="w-4 h-4 shrink-0 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75">
                <path stroke-linecap="round" stroke-linejoin="round" d="M3.75 21h16.5M4.5 3h15M5.25 3v18m13.5-18v18M9 6.75h1.5m-1.5 3h1.5m-1.5 3h1.5m3-6H15m-1.5 3H15m-1.5 3H15M9 21v-3.375c0-.621.504-1.125 1.125-1.125h3.75c.621 0 1.125.504 1.125 1.125V21" />
              </svg>
              <span>EOD / Áreas / Deptos</span>
            </router-link>
            <router-link
              to="/catalogs/employees"
              class="flex items-center gap-2.5 px-3 py-2 rounded-lg transition-colors hover:bg-slate-800/70 hover:text-white"
              active-class="bg-slate-800 text-white font-semibold"
            >
              <svg class="w-4 h-4 shrink-0 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75">
                <path stroke-linecap="round" stroke-linejoin="round" d="M18 18.72a9.094 9.094 0 003.741-.479 3 3 0 00-4.682-2.72m.94 3.198l.001.031c0 .225-.012.447-.037.666A11.944 11.944 0 0112 21c-2.17 0-4.207-.576-5.963-1.584A6.062 6.062 0 016 18.719m12 0a5.971 5.971 0 00-.941-3.197m0 0A5.995 5.995 0 0012 12.75a5.995 5.995 0 00-5.058 2.772m0 0a3 3 0 00-4.681 2.72 8.986 8.986 0 003.74.477m.94-3.197a5.971 5.971 0 00-.94 3.197M15 6.75a3 3 0 11-6 0 3 3 0 016 0zm6 3a2.25 2.25 0 11-4.5 0 2.25 2.25 0 014.5 0zm-13.5 0a2.25 2.25 0 11-4.5 0 2.25 2.25 0 014.5 0z" />
              </svg>
              <span>Personal</span>
            </router-link>
            <router-link
              to="/catalogs/categories"
              class="flex items-center gap-2.5 px-3 py-2 rounded-lg transition-colors hover:bg-slate-800/70 hover:text-white"
              active-class="bg-slate-800 text-white font-semibold"
            >
              <svg class="w-4 h-4 shrink-0 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75">
                <path stroke-linecap="round" stroke-linejoin="round" d="M9.568 3H5.25A2.25 2.25 0 003 5.25v4.318c0 .597.237 1.17.659 1.591l9.581 9.581c.699.699 1.78.872 2.607.33a18.095 18.095 0 005.223-5.223c.542-.827.369-1.908-.33-2.607L11.16 3.66A2.25 2.25 0 009.568 3z" />
                <path stroke-linecap="round" stroke-linejoin="round" d="M6 6h.008v.008H6V6z" />
              </svg>
              <span>Categorías</span>
            </router-link>
            <router-link
              to="/catalogs/statuses"
              class="flex items-center gap-2.5 px-3 py-2 rounded-lg transition-colors hover:bg-slate-800/70 hover:text-white"
              active-class="bg-slate-800 text-white font-semibold"
            >
              <svg class="w-4 h-4 shrink-0 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75">
                <path stroke-linecap="round" stroke-linejoin="round" d="M3.75 6A2.25 2.25 0 016 3.75h2.25A2.25 2.25 0 0110.5 6v2.25a2.25 2.25 0 01-2.25 2.25H6a2.25 2.25 0 01-2.25-2.25V6zM3.75 15.75A2.25 2.25 0 016 13.5h2.25a2.25 2.25 0 012.25 2.25V18a2.25 2.25 0 01-2.25 2.25H6A2.25 2.25 0 013.75 18v-2.25zM13.5 6a2.25 2.25 0 012.25-2.25H18A2.25 2.25 0 0120.25 6v2.25A2.25 2.25 0 0118 10.5h-2.25a2.25 2.25 0 01-2.25-2.25V6zM13.5 15.75a2.25 2.25 0 012.25-2.25H18a2.25 2.25 0 012.25 2.25V18A2.25 2.25 0 0118 20.25h-2.25A2.25 2.25 0 0113.5 18v-2.25z" />
              </svg>
              <span>Estados</span>
            </router-link>
          </div>
        </div>

        <div>
          <button
            type="button"
            @click="reportsOpen = !reportsOpen"
            class="w-full flex items-center justify-between px-3 py-2 rounded-lg text-slate-300 transition-colors hover:bg-slate-800/70 hover:text-white"
          >
            <span class="flex items-center gap-2.5">
              <svg class="w-4 h-4 shrink-0 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75">
                <path stroke-linecap="round" stroke-linejoin="round" d="M3 13.125C3 12.504 3.504 12 4.125 12h2.25c.621 0 1.125.504 1.125 1.125v6.75C7.5 20.496 6.996 21 6.375 21h-2.25A1.125 1.125 0 013 19.875v-6.75zM9.75 8.625c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125v11.25c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V8.625zM16.5 4.125c0-.621.504-1.125 1.125-1.125h2.25C20.496 3 21 3.504 21 4.125v15.75c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V4.125z" />
              </svg>
              <span>Reportes</span>
            </span>
            <svg
              class="w-3.5 h-3.5 text-slate-400 transition-transform duration-150"
              :class="reportsOpen ? 'rotate-180' : ''"
              viewBox="0 0 20 20"
              fill="currentColor"
            >
              <path fill-rule="evenodd" d="M5.23 7.21a.75.75 0 011.06.02L10 11.168l3.71-3.938a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z" clip-rule="evenodd" />
            </svg>
          </button>
          <div v-if="reportsOpen" class="mt-1 ml-5 pl-3 border-l border-slate-700/80 space-y-1">
            <router-link
              to="/reports"
              class="flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-[12.5px] transition-colors hover:bg-slate-800/60 hover:text-white"
              active-class="text-indigo-300 font-semibold bg-indigo-500/10"
            >
              <svg class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75">
                <path stroke-linecap="round" stroke-linejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m0 12.75h7.5m-7.5 3H12M10.5 2.25H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z" />
              </svg>
              <span>Inventario y Actas</span>
            </router-link>
          </div>
        </div>

        <div v-if="isAdmin">
          <button
            type="button"
            @click="adminOpen = !adminOpen"
            class="w-full flex items-center justify-between px-3 py-2 rounded-lg text-slate-300 transition-colors hover:bg-slate-800/70 hover:text-white"
          >
            <span class="flex items-center gap-2.5">
              <svg class="w-4 h-4 shrink-0 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75">
                <path stroke-linecap="round" stroke-linejoin="round" d="M9.594 3.94c.09-.542.56-.94 1.11-.94h2.593c.55 0 1.02.398 1.11.94l.213 1.281c.063.374.313.686.645.87.074.04.147.083.22.127.324.196.72.257 1.075.124l1.217-.456a1.125 1.125 0 011.37.49l1.296 2.247a1.125 1.125 0 01-.26 1.431l-1.003.827c-.293.24-.438.613-.431.992a6.759 6.759 0 010 .255c-.007.378.138.75.43.99l1.005.828c.424.35.534.954.26 1.43l-1.298 2.247a1.125 1.125 0 01-1.369.491l-1.217-.456c-.355-.133-.75-.072-1.076.124a6.57 6.57 0 01-.22.128c-.331.183-.581.495-.644.869l-.213 1.28c-.09.543-.56.941-1.11.941h-2.594c-.55 0-1.02-.398-1.11-.94l-.213-1.281c-.062-.374-.312-.686-.644-.87a6.52 6.52 0 01-.22-.127c-.325-.196-.72-.257-1.076-.124l-1.217.456a1.125 1.125 0 01-1.369-.49l-1.297-2.247a1.125 1.125 0 01.26-1.431l1.004-.827c.292-.24.437-.613.43-.992a6.932 6.932 0 010-.255c.007-.378-.138-.75-.43-.99l-1.004-.828a1.125 1.125 0 01-.26-1.43l1.297-2.247a1.125 1.125 0 011.37-.491l1.216.456c.356.133.751.072 1.076-.124.072-.044.146-.087.22-.128.332-.183.582-.495.644-.869l.214-1.281z" />
                <path stroke-linecap="round" stroke-linejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
              <span>Administración</span>
            </span>
            <svg
              class="w-3.5 h-3.5 text-slate-400 transition-transform duration-150"
              :class="adminOpen ? 'rotate-180' : ''"
              viewBox="0 0 20 20"
              fill="currentColor"
            >
              <path fill-rule="evenodd" d="M5.23 7.21a.75.75 0 011.06.02L10 11.168l3.71-3.938a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z" clip-rule="evenodd" />
            </svg>
          </button>
          <div v-if="adminOpen" class="mt-1 ml-5 pl-3 border-l border-slate-700/80 space-y-1">
            <router-link
              to="/admin/users"
              class="flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-[12.5px] transition-colors hover:bg-slate-800/60 hover:text-white"
              active-class="text-indigo-300 font-semibold bg-indigo-500/10"
            >
              <svg class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75">
                <path stroke-linecap="round" stroke-linejoin="round" d="M15 19.128a9.38 9.38 0 002.625.372 9.337 9.337 0 004.121-.952 4.125 4.125 0 00-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 018.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0111.964-3.07M12 6.375a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0zm8.25 2.25a2.625 2.625 0 11-5.25 0 2.625 2.625 0 015.25 0z" />
              </svg>
              <span>Usuarios</span>
            </router-link>
            <router-link
              to="/admin/settings"
              class="flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-[12.5px] transition-colors hover:bg-slate-800/60 hover:text-white"
              active-class="text-indigo-300 font-semibold bg-indigo-500/10"
            >
              <svg class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75">
                <path stroke-linecap="round" stroke-linejoin="round" d="M10.5 6h9.75M10.5 6a1.5 1.5 0 11-3 0m3 0a1.5 1.5 0 10-3 0M3.75 6H7.5m3 12h9.75m-9.75 0a1.5 1.5 0 01-3 0m3 0a1.5 1.5 0 00-3 0m-3.75 0H7.5m9-6h3.75m-3.75 0a1.5 1.5 0 01-3 0m3 0a1.5 1.5 0 00-3 0m-9.75 0h9.75" />
              </svg>
              <span>Ajustes</span>
            </router-link>
          </div>
        </div>
      </nav>

      <div class="p-3 border-t border-slate-800">
        <button
          type="button"
          @click="logout"
          class="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-slate-400 transition-colors hover:bg-rose-500/10 hover:text-rose-300"
        >
          <svg class="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75">
            <path stroke-linecap="round" stroke-linejoin="round" d="M15.75 9V5.25A2.25 2.25 0 0013.5 3h-6a2.25 2.25 0 00-2.25 2.25v13.5A2.25 2.25 0 007.5 21h6a2.25 2.25 0 002.25-2.25V15M12 9l-3 3m0 0l3 3m-3-3h12.75" />
          </svg>
          <span>Cerrar sesión</span>
        </button>
      </div>
    </aside>

    <div class="flex-1 flex flex-col min-w-0">
      <header class="h-16 bg-white border-b border-slate-200 px-6 flex items-center justify-between print:hidden">
        <button
          type="button"
          @click="sidebarOpen = !sidebarOpen"
          class="p-2 rounded-lg text-slate-600 hover:bg-slate-100"
          aria-label="Alternar menú"
        >
          <svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75">
            <path stroke-linecap="round" stroke-linejoin="round" d="M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25h16.5" />
          </svg>
        </button>

        <div class="flex items-center gap-3">
          <div class="text-right leading-tight">
            <div class="text-xs font-semibold text-slate-800">{{ auth.userName }}</div>
            <div class="text-[10px] uppercase tracking-wider text-slate-500">{{ auth.userRole }}</div>
          </div>
          <div class="w-9 h-9 rounded-full bg-sky-700 text-white text-xs font-bold flex items-center justify-center shrink-0 shadow-xs">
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