<script setup>
import { computed, onMounted, ref } from 'vue'
import api from '../api/axios'
import { useAuthStore } from '../stores/auth'

const authStore = useAuthStore()

const kpis = ref({
  total: 0,
  available: 0,
  inCustody: 0,
  maintenance: 0,
  disposed: 0,
  pendingEsbye: 0,
  totalValue: 0,
})
const recentTransactions = ref([])
const locations = ref([])

const activeEod = computed(() => {
  if (authStore.userEod?.code || authStore.userEod?.name) {
    return authStore.userEod
  }
  const first = locations.value?.[0]
  if (!first) return null
  return { code: first.code || '', name: first.name || '' }
})

const eodBadgeLabel = computed(() => {
  const eod = activeEod.value
  if (!eod) return 'EOD: —'
  if (eod.code && eod.name) return `${eod.code} · ${eod.name}`
  return eod.code || eod.name
})

const fetchAllProducts = async () => {
  const all = []
  let page = 1
  let lastPage = 1

  do {
    const { data } = await api.get('/products', { params: { page, per_page: 100 } })
    const batch = data.data || []
    all.push(...batch)
    lastPage = data.last_page || 1
    page += 1
  } while (page <= lastPage && page <= 50)

  return all
}

onMounted(async () => {
  try {
    const [pendingRes, txRes, products, eodsRes] = await Promise.all([
      api.get('/transactions', { params: { registered_esbye: 0, per_page: 1 } }),
      api.get('/transactions', { params: { per_page: 5 } }),
      fetchAllProducts(),
      api.get('/catalogs/eods', { params: { per_page: 50 } }).catch(() => ({ data: { data: [] } })),
    ])

    kpis.value.pendingEsbye = pendingRes.data.total ?? 0
    recentTransactions.value = txRes.data.data || []
    locations.value = eodsRes.data.data || eodsRes.data || []

    let available = 0
    let inCustody = 0
    let maintenance = 0
    let disposed = 0
    let totalValue = 0

    for (const item of products) {
      const statusName = String(item.status?.name || '').toLowerCase()
      const isDisposed = /baja|descargo|desincorpor/.test(statusName)
      const isMaintenance = /manten|repar/.test(statusName)
      const isAvailable = /disponible|bodega|libre/.test(statusName)

      if (isDisposed) {
        disposed += 1
      } else {
        totalValue += Number(item.price_in ?? item.book_value ?? item.value ?? 0) || 0
      }

      if (isMaintenance) {
        maintenance += 1
      }

      if (item.current_employee_id || /custodia|asignado|encargo/.test(statusName)) {
        inCustody += 1
      } else if (isAvailable) {
        available += 1
      }
    }

    kpis.value.total = products.length
    kpis.value.available = available
    kpis.value.inCustody = inCustody
    kpis.value.maintenance = maintenance
    kpis.value.disposed = disposed
    kpis.value.totalValue = Number(totalValue.toFixed(2))
  } catch (e) {
    console.error(e)
  }
})
</script>

<template>
  <div class="space-y-6">
    <div class="flex items-center justify-between gap-3">
      <h1 class="text-lg font-bold text-slate-900 truncate">Panel de Control - Activo Fijo</h1>
      <span
        :title="activeEod?.name || 'Entidad Operativa Desconcentrada'"
        class="shrink-0 inline-flex items-center gap-1.5 rounded-full bg-indigo-50 border border-indigo-200 px-3 py-1 text-[11px] font-semibold text-indigo-700 max-w-65 truncate"
      >
        <span class="h-1.5 w-1.5 rounded-full bg-indigo-600 shrink-0"></span>
        <span class="truncate">{{ eodBadgeLabel }}</span>
      </span>
    </div>

    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4">
      <div class="bg-white rounded-lg border border-slate-200 border-t-4 border-t-indigo-600 p-4">
        <div class="text-[10px] font-bold uppercase text-slate-500">Total Activos</div>
        <div class="text-2xl font-bold text-slate-900 mt-2">{{ kpis.total }}</div>
        <div class="text-[11px] text-slate-400 mt-1">Inventario global</div>
      </div>

      <div class="bg-white rounded-lg border border-slate-200 border-t-4 border-t-emerald-500 p-4">
        <div class="text-[10px] font-bold uppercase text-slate-500">Disponibles</div>
        <div class="text-2xl font-bold text-emerald-600 mt-2">{{ kpis.available }}</div>
        <div class="text-[11px] text-slate-400 mt-1">Listos en bodega</div>
      </div>

      <div class="bg-white rounded-lg border border-slate-200 border-t-4 border-t-amber-500 p-4">
        <div class="text-[10px] font-bold uppercase text-slate-500">En Custodia</div>
        <div class="text-2xl font-bold text-amber-600 mt-2">{{ kpis.inCustody }}</div>
        <div class="text-[11px] text-slate-400 mt-1">Asignados a personal</div>
      </div>

      <div class="bg-white rounded-lg border border-slate-200 border-t-4 border-t-rose-500 p-4">
        <div class="text-[10px] font-bold uppercase text-slate-500">Pendientes ESBYE</div>
        <div class="text-2xl font-bold text-rose-600 mt-2">{{ kpis.pendingEsbye }}</div>
        <div class="text-[11px] text-slate-400 mt-1">Por regularizar</div>
      </div>

      <div class="bg-white rounded-lg border border-slate-200 border-t-4 border-t-slate-600 p-4">
        <div class="text-[10px] font-bold uppercase text-slate-500">Bajas / Descargos</div>
        <div class="text-2xl font-bold text-slate-700 mt-2">{{ kpis.disposed }}</div>
        <div class="text-[11px] text-slate-400 mt-1">Desincorporados</div>
      </div>

      <div class="bg-white rounded-lg border border-slate-200 border-t-4 border-t-sky-500 p-4">
        <div class="text-[10px] font-bold uppercase text-slate-500">Valor Total</div>
        <div class="text-2xl font-bold text-sky-600 mt-2">${{ Number(kpis.totalValue).toLocaleString('es-EC', { minimumFractionDigits: 2 }) }}</div>
        <div class="text-[11px] text-slate-400 mt-1">Costo de inventario</div>
      </div>
    </div>

    <div class="grid grid-cols-1 xl:grid-cols-2 gap-6">
      <div class="bg-white rounded-lg border border-slate-200 p-5">
        <div class="flex items-center justify-between mb-4">
          <h2 class="text-xs font-bold uppercase tracking-wide text-indigo-700">Transacciones Recientes</h2>
          <router-link to="/transactions" class="text-[11px] font-semibold px-2.5 py-1 rounded border border-indigo-600 text-indigo-600">
            VER TODAS
          </router-link>
        </div>
        <table class="w-full text-xs text-left">
          <thead class="text-[10px] uppercase text-slate-500 border-b">
            <tr>
              <th class="py-2">Documento</th>
              <th class="py-2">Tipo</th>
              <th class="py-2">Fecha</th>
              <th class="py-2">ESBYE</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="tx in recentTransactions" :key="tx.id" class="border-b border-slate-100">
              <td class="py-2 font-medium">{{ tx.document_number }}</td>
              <td class="py-2">{{ tx.transaction_type?.name || tx.transaction_type?.code }}</td>
              <td class="py-2">{{ tx.transaction_date?.slice(0, 10) }}</td>
              <td class="py-2">
                <span class="px-2 py-0.5 rounded text-[10px] font-semibold"
                  :class="tx.registered_esbye ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'">
                  {{ tx.registered_esbye ? 'Registrado' : 'Pendiente' }}
                </span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <div class="bg-white rounded-lg border border-slate-200 p-5">
        <div class="flex items-center justify-between mb-4">
          <h2 class="text-xs font-bold uppercase tracking-wide text-indigo-700">Distribución EOD / Área / Depto</h2>
          <router-link to="/catalogs/locations" class="text-[11px] font-semibold px-2.5 py-1 rounded border border-indigo-600 text-indigo-600">
            GESTIONAR
          </router-link>
        </div>
        <div class="grid grid-cols-2 gap-3">
          <div v-for="loc in locations" :key="loc.id" class="rounded-lg bg-slate-50 border border-slate-200 p-3 text-center">
            <div class="text-xs font-semibold text-slate-800">{{ loc.name }}</div>
            <div class="text-[10px] text-slate-500 mt-0.5">{{ loc.code }}</div>
          </div>
          <div v-if="!locations.length" class="col-span-2 text-xs text-slate-400 py-6 text-center">
            Sin EODs registradas.
          </div>
        </div>
      </div>
    </div>
  </div>
</template>