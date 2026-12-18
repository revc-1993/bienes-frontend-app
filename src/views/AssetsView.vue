<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import api from '../api/axios'

const router = useRouter()

const assets = ref([])
const search = ref('')
const esbyeFilter = ref('')
const loading = ref(false)
const error = ref('')

// Modal de características y auditoría
const selectedAsset = ref(null)
const audits = ref([])
const formChar = ref({
  brand: '',
  model: '',
  serial_number: '',
  color: '',
  condition: 'BUENO',
  notes: '',
})
const savingChar = ref(false)

const currentRole = computed(() => {
  try {
    const rawUser = localStorage.getItem('user')
    const parsed = rawUser ? JSON.parse(rawUser) : null
    return (parsed?.role || '').toLowerCase()
  } catch {
    return ''
  }
})

const canEditCharacteristicsDirect = computed(() =>
  ['admin', 'root'].includes(currentRole.value)
)

const isActive = (val) => val === true || val === 1 || val === '1' || val === 'true'

const formatMoney = (val) => {
  const num = Number(val)
  if (val === null || val === undefined || val === '' || Number.isNaN(num)) return '-'
  return new Intl.NumberFormat('es-EC', { style: 'currency', currency: 'USD' }).format(num)
}

const formatCustodian = (item) => {
  const emp = item.current_employee || item.employee
  if (!emp) return 'Sin asignar'
  const fullName = [emp.name, emp.lastname].filter(Boolean).join(' ').trim() || emp.full_name || ''
  return emp.ci ? `${fullName || 'Funcionario'} (${emp.ci})` : (fullName || 'Sin asignar')
}

const fetchAssets = async () => {
  loading.value = true
  error.value = ''
  try {
    const params = { per_page: 25 }
    if (search.value.trim()) params.search = search.value.trim()
    if (esbyeFilter.value !== '') params.registered_esbye = esbyeFilter.value

    const { data } = await api.get('/products', { params })
    assets.value = data.data || []
  } catch (e) {
    error.value = e.response?.data?.message || 'No se pudieron cargar los activos.'
  } finally {
    loading.value = false
  }
}

const openAssetModal = async (asset) => {
  if (!canEditCharacteristicsDirect.value) return
  selectedAsset.value = asset
  formChar.value = {
    brand: asset.brand || '',
    model: asset.model || '',
    serial_number: asset.serial_number || '',
    color: asset.color || '',
    condition: asset.condition || 'BUENO',
    notes: asset.notes || '',
  }
  audits.value = []
  try {
    const { data } = await api.get(`/products/${asset.id}/audits`)
    audits.value = data.data || data || []
  } catch {
    audits.value = []
  }
}

const goToTransactionCharacteristics = (asset) => {
  router.push({
    path: '/transactions',
    query: { type: 'characteristics', product_id: asset.id },
  })
}

const saveCharacteristics = async () => {
  if (!selectedAsset.value || !canEditCharacteristicsDirect.value) return
  savingChar.value = true
  error.value = ''
  try {
    await api.patch(`/products/${selectedAsset.value.id}/characteristics`, formChar.value)
    await fetchAssets()
    selectedAsset.value = null
  } catch (e) {
    error.value = e.response?.data?.message || 'Error al actualizar características.'
  } finally {
    savingChar.value = false
  }
}

onMounted(fetchAssets)
</script>

<template>
  <div class="space-y-4">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 class="text-lg font-bold text-slate-900">Inventario de Activos Fijos</h1>
        <p class="text-xs text-slate-500">Custodia actual, jerarquía EOD/Área/Depto, estado ESBYE y auditoría</p>
      </div>
      <div class="flex flex-wrap gap-2">
        <input
          v-model="search"
          type="text"
          placeholder="Código, serie, descripción..."
          class="rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white"
        />
        <select
          v-model="esbyeFilter"
          class="rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white"
        >
          <option value="">ESBYE: Todos</option>
          <option value="1">Registrados</option>
          <option value="0">Pendientes</option>
        </select>
        <button
          @click="fetchAssets"
          class="rounded-lg bg-indigo-600 text-white px-4 py-2 text-xs font-semibold hover:bg-indigo-700"
        >
          Filtrar
        </button>
      </div>
    </div>

    <div v-if="error" class="p-3 rounded-lg bg-red-50 text-red-700 text-xs">{{ error }}</div>

    <div class="bg-white rounded-lg border border-slate-200 overflow-x-auto">
      <table class="w-full text-xs text-left">
        <thead class="bg-slate-50 text-slate-600 border-b uppercase text-[10px]">
          <tr>
            <th class="p-3">Categoría</th>
            <th class="p-3">Código ESBYE</th>
            <th class="p-3">Bien / Serie - Marca - Modelo</th>
            <th class="p-3">Custodio actual</th>
            <th class="p-3 text-right">Valor contable</th>
            <th class="p-3">Estado registro</th>
            <th class="p-3 text-right">Acciones</th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="!loading && !assets.length">
            <td colspan="7" class="p-6 text-center text-slate-400">Sin activos registrados.</td>
          </tr>
          <tr
            v-for="item in assets"
            :key="item.id"
            class="border-b border-slate-100 hover:bg-slate-50"
          >
            <td class="p-3 text-slate-700">
              {{ item.category?.name || item.category_name || '-' }}
            </td>
            <td class="p-3 font-mono text-slate-900">
              {{ item.esbye_code || item.code_esbye || '-' }}
            </td>
            <td class="p-3">
              <div class="font-semibold text-slate-900">{{ item.description || item.name || 'Bien' }}</div>
              <div class="text-[11px] text-slate-500">
                {{ [item.serial_number || item.serial, item.brand, item.model].filter(Boolean).join(' - ') || '-' }}
              </div>
            </td>
            <td class="p-3 text-slate-700">
              {{ formatCustodian(item) }}
            </td>
            <td class="p-3 text-right font-medium text-slate-900">
              {{ formatMoney(item.price_in ?? item.book_value ?? item.value) }}
            </td>
            <td class="p-3">
              <span
                class="px-2 py-0.5 rounded text-[10px] font-semibold"
                :class="isActive(item.is_active) ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-700'"
              >
                {{ isActive(item.is_active) ? 'Activo' : 'Inactivo' }}
              </span>
            </td>
            <td class="p-3 text-right whitespace-nowrap">
              <button
                v-if="canEditCharacteristicsDirect"
                type="button"
                @click="openAssetModal(item)"
                class="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-100"
              >
                Características / Auditoría
              </button>
              <button
                v-else
                type="button"
                @click="goToTransactionCharacteristics(item)"
                class="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-100"
                title="Los operadores deben realizar el cambio mediante transacción"
              >
                Vía transacción
              </button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- Modal de características y auditoría (solo admin / root) -->
    <div
      v-if="selectedAsset && canEditCharacteristicsDirect"
      class="fixed inset-0 bg-slate-900/50 flex items-center justify-center p-4 z-50"
    >
      <div class="bg-white rounded-xl border border-slate-200 max-w-xl w-full p-6 space-y-4">
        <div class="flex items-center justify-between">
          <h2 class="text-sm font-bold text-slate-900">{{ selectedAsset.description }}</h2>
          <button @click="selectedAsset = null" class="text-slate-400 hover:text-slate-700">✕</button>
        </div>

        <div class="grid grid-cols-2 gap-3 text-xs">
          <input
            v-model="formChar.brand"
            placeholder="Marca"
            class="rounded border border-slate-300 px-3 py-2"
          />
          <input
            v-model="formChar.model"
            placeholder="Modelo"
            class="rounded border border-slate-300 px-3 py-2"
          />
          <input
            v-model="formChar.serial_number"
            placeholder="N° Serie"
            class="rounded border border-slate-300 px-3 py-2"
          />
          <input
            v-model="formChar.color"
            placeholder="Color"
            class="rounded border border-slate-300 px-3 py-2"
          />
        </div>

        <div class="flex justify-end gap-2">
          <button
            @click="selectedAsset = null"
            class="px-3 py-2 text-xs rounded border border-slate-300"
          >
            Cancelar
          </button>
          <button
            @click="saveCharacteristics"
            :disabled="savingChar"
            class="px-4 py-2 text-xs rounded bg-indigo-600 text-white font-semibold"
          >
            {{ savingChar ? 'Guardando...' : 'Guardar características' }}
          </button>
        </div>

        <div class="border-t pt-3">
          <div class="text-[11px] font-bold uppercase text-slate-500 mb-2">Auditoría de cambios</div>
          <div v-if="!audits.length" class="text-xs text-slate-400">Sin registros de auditoría.</div>
          <ul v-else class="space-y-1 text-xs max-h-40 overflow-y-auto">
            <li
              v-for="(a, idx) in audits"
              :key="idx"
              class="p-2 rounded bg-slate-50 border border-slate-100"
            >
              {{ a.field || a.event || 'Cambio' }} — {{ a.created_at?.slice(0, 16) }}
            </li>
          </ul>
        </div>
      </div>
    </div>
  </div>
</template>