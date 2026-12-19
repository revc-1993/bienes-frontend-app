<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import api from '../api/axios'
import TablePagination from '../components/TablePagination.vue'

const router = useRouter()

const assets = ref([])
const search = ref('')
const esbyeFilter = ref('')
const loading = ref(false)
const error = ref('')

const pagination = ref({
  current_page: 1,
  last_page: 1,
  per_page: 25,
  total: 0,
  from: 0,
  to: 0,
})

// Modal de características y auditoría (admin / root)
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

// Modal de detalle completo del bien (todos los roles)
const detailOpen = ref(false)
const detailLoading = ref(false)
const detailError = ref('')
const detailAsset = ref(null)
const detailAudits = ref([])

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

const isRegisteredEsbye = (item) =>
  Boolean(item?.registered_esbye ?? item?.esbye_registered ?? false)

const formatMoney = (val) => {
  const num = Number(val)
  if (val === null || val === undefined || val === '' || Number.isNaN(num)) return '-'
  return new Intl.NumberFormat('es-EC', { style: 'currency', currency: 'USD' }).format(num)
}

const formatDateTime = (val) => {
  if (!val) return '-'
  const d = new Date(val)
  if (Number.isNaN(d.getTime())) return String(val)
  return d.toLocaleString('es-EC', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
}

const formatCustodian = (item) => {
  const emp = item?.current_employee || item?.employee || item?.custodian
  if (!emp) return 'Sin asignar'
  const fullName = [emp.name, emp.lastname].filter(Boolean).join(' ').trim() || emp.full_name || ''
  return emp.ci ? `${fullName || 'Funcionario'} (${emp.ci})` : (fullName || 'Sin asignar')
}

const formatDepartment = (item) => {
  const dept = item?.current_department || item?.department || item?.current_employee?.department
  if (!dept) return '-'
  return [dept.name, dept.location].filter(Boolean).join(' — ') || '-'
}

const formatHierarchy = (item) => {
  const dept = item?.current_department || item?.department || item?.current_employee?.department
  const area = dept?.area
  const eod = area?.eod || item?.eod
  const parts = [
    eod?.code ? `EOD ${eod.code}` : eod?.name,
    area?.name,
    dept?.name,
  ].filter(Boolean)
  return parts.length ? parts.join(' / ') : '-'
}

const formatStatus = (item) =>
  item?.status?.name || item?.status?.key || item?.status_name || item?.status || '-'

const fetchAssets = async (targetPage = pagination.value.current_page) => {
  loading.value = true
  error.value = ''
  try {
    const params = {
      page: targetPage,
      per_page: pagination.value.per_page,
    }
    if (search.value.trim()) params.search = search.value.trim()
    if (esbyeFilter.value !== '') params.registered_esbye = esbyeFilter.value

    const { data } = await api.get('/products', { params })
    const list = Array.isArray(data?.data) ? data.data : []
    const meta = data?.meta || data

    assets.value = list
    pagination.value = {
      current_page: Number(meta?.current_page ?? targetPage) || 1,
      last_page: Number(meta?.last_page ?? 1) || 1,
      per_page: Number(meta?.per_page ?? pagination.value.per_page) || 25,
      total: Number(meta?.total ?? list.length) || 0,
      from: Number(meta?.from ?? (list.length ? 1 : 0)) || 0,
      to: Number(meta?.to ?? list.length) || 0,
    }
  } catch (e) {
    error.value = e.response?.data?.message || 'No se pudieron cargar los activos.'
  } finally {
    loading.value = false
  }
}

const onFilterSubmit = () => fetchAssets(1)

const onPageChange = (newPage) => fetchAssets(newPage)

const onPerPageChange = (newPerPage) => {
  pagination.value.per_page = newPerPage
  fetchAssets(1)
}

watch(esbyeFilter, () => {
  fetchAssets(1)
})

const openDetailModal = async (asset) => {
  detailAsset.value = asset
  detailAudits.value = []
  detailError.value = ''
  detailOpen.value = true
  detailLoading.value = true

  const [detailRes, auditRes] = await Promise.allSettled([
    api.get(`/products/${asset.id}`),
    api.get(`/products/${asset.id}/audits`),
  ])

  if (detailRes.status === 'fulfilled') {
    const payload = detailRes.value?.data?.data && typeof detailRes.value.data.data === 'object'
      ? detailRes.value.data.data
      : detailRes.value?.data
    if (payload && typeof payload === 'object' && payload.id) {
      detailAsset.value = { ...asset, ...payload }
    }
  } else if (detailRes.reason?.response?.status && detailRes.reason.response.status !== 404) {
    detailError.value = 'No se pudieron refrescar todos los campos desde el servidor; se muestran los datos cargados.'
  }

  if (auditRes.status === 'fulfilled') {
    const auditPayload = auditRes.value?.data
    detailAudits.value = Array.isArray(auditPayload?.data)
      ? auditPayload.data
      : (Array.isArray(auditPayload) ? auditPayload : [])
  }

  detailLoading.value = false
}

const closeDetailModal = () => {
  detailOpen.value = false
  detailAsset.value = null
  detailAudits.value = []
  detailError.value = ''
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
    path: '/transactions/new',
    query: { mode: 'characteristics', product_id: asset.id },
  })
}

const saveCharacteristics = async () => {
  if (!selectedAsset.value || !canEditCharacteristicsDirect.value) return
  savingChar.value = true
  error.value = ''
  try {
    await api.patch(`/products/${selectedAsset.value.id}/characteristics`, formChar.value)
    await fetchAssets(pagination.value.current_page)
    selectedAsset.value = null
  } catch (e) {
    error.value = e.response?.data?.message || 'Error al actualizar características.'
  } finally {
    savingChar.value = false
  }
}

onMounted(() => fetchAssets(1))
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
          @keyup.enter="onFilterSubmit"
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
          type="button"
          @click="onFilterSubmit"
          class="rounded-lg bg-indigo-600 text-white px-4 py-2 text-xs font-semibold hover:bg-indigo-700"
        >
          Filtrar
        </button>
      </div>
    </div>

    <div v-if="error" class="p-3 rounded-lg bg-red-50 text-red-700 text-xs">{{ error }}</div>

    <div class="bg-white rounded-lg border border-slate-200 overflow-hidden">
      <div class="overflow-x-auto">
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
            <tr v-if="loading">
              <td colspan="7" class="p-6 text-center text-slate-400">Cargando activos...</td>
            </tr>
            <tr v-else-if="!assets.length">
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
                <div class="inline-flex items-center justify-end gap-1.5">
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
                  <button
                    type="button"
                    @click="openDetailModal(item)"
                    class="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                  >
                    Ver detalles
                  </button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <TablePagination
        :page="pagination.current_page"
        :last-page="pagination.last_page"
        :total="pagination.total"
        :per-page="pagination.per_page"
        :from="pagination.from"
        :to="pagination.to"
        :loading="loading"
        :per-page-options="[15, 25, 50, 100]"
        show-jump
        @update:page="onPageChange"
        @update:perPage="onPerPageChange"
      />
    </div>

    <!-- Modal de detalle completo del bien -->
    <div
      v-if="detailOpen && detailAsset"
      class="fixed inset-0 bg-slate-900/50 flex items-center justify-center p-4 z-50"
      @click.self="closeDetailModal"
    >
      <div class="bg-white rounded-xl border border-slate-200 max-w-3xl w-full max-h-[90vh] overflow-y-auto shadow-xl text-xs">
        <div class="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-slate-200 bg-white px-6 py-4">
          <div>
            <div class="flex flex-wrap items-center gap-2">
              <span class="font-mono text-sm font-bold text-indigo-700">
                {{ detailAsset.esbye_code || detailAsset.code_esbye || `#${detailAsset.id}` }}
              </span>
              <span
                class="px-2 py-0.5 rounded-full text-[10px] font-semibold"
                :class="isActive(detailAsset.is_active) ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-700'"
              >
                {{ isActive(detailAsset.is_active) ? 'Activo' : 'Inactivo' }}
              </span>
              <span
                class="px-2 py-0.5 rounded-full text-[10px] font-semibold"
                :class="isRegisteredEsbye(detailAsset) ? 'bg-sky-100 text-sky-800' : 'bg-amber-100 text-amber-800'"
              >
                {{ isRegisteredEsbye(detailAsset) ? 'ESBYE Registrado' : 'ESBYE Pendiente' }}
              </span>
            </div>
            <h2 class="mt-1 text-base font-bold text-slate-900">
              {{ detailAsset.description || detailAsset.name || 'Detalle del bien' }}
            </h2>
          </div>
          <button
            type="button"
            @click="closeDetailModal"
            class="rounded-lg border border-slate-200 px-2.5 py-1 text-slate-600 hover:bg-slate-100 font-semibold"
          >
            ✕
          </button>
        </div>

        <div class="p-6 space-y-5">
          <div v-if="detailLoading" class="rounded-lg bg-slate-50 px-3 py-2 text-slate-500">
            Consultando información completa del bien...
          </div>
          <div v-if="detailError" class="rounded-lg bg-amber-50 px-3 py-2 text-amber-800">
            {{ detailError }}
          </div>

          <section class="space-y-2">
            <h3 class="text-[11px] font-bold uppercase tracking-wider text-slate-500">Identificación y características</h3>
            <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <div class="rounded-lg border border-slate-200 bg-slate-50 p-3">
                <div class="text-[10px] font-semibold uppercase text-slate-500">ID interno</div>
                <div class="mt-0.5 font-mono font-semibold text-slate-900">{{ detailAsset.id }}</div>
              </div>
              <div class="rounded-lg border border-slate-200 bg-slate-50 p-3">
                <div class="text-[10px] font-semibold uppercase text-slate-500">Categoría</div>
                <div class="mt-0.5 font-medium text-slate-900">
                  {{ detailAsset.category?.name || detailAsset.category_name || '-' }}
                </div>
              </div>
              <div class="rounded-lg border border-slate-200 bg-slate-50 p-3">
                <div class="text-[10px] font-semibold uppercase text-slate-500">Estado operativo</div>
                <div class="mt-0.5 font-medium text-slate-900">{{ formatStatus(detailAsset) }}</div>
              </div>
              <div class="rounded-lg border border-slate-200 bg-slate-50 p-3">
                <div class="text-[10px] font-semibold uppercase text-slate-500">Serie (serial_number)</div>
                <div class="mt-0.5 font-mono text-slate-900">
                  {{ detailAsset.serial_number || detailAsset.serial || '-' }}
                </div>
              </div>
              <div class="rounded-lg border border-slate-200 bg-slate-50 p-3">
                <div class="text-[10px] font-semibold uppercase text-slate-500">Marca / Modelo</div>
                <div class="mt-0.5 text-slate-900">
                  {{ [detailAsset.brand, detailAsset.model].filter(Boolean).join(' / ') || '-' }}
                </div>
              </div>
              <div class="rounded-lg border border-slate-200 bg-slate-50 p-3">
                <div class="text-[10px] font-semibold uppercase text-slate-500">Color / Condición</div>
                <div class="mt-0.5 text-slate-900">
                  {{ [detailAsset.color, detailAsset.condition].filter(Boolean).join(' · ') || '-' }}
                </div>
              </div>
            </div>
          </section>

          <section class="space-y-2">
            <h3 class="text-[11px] font-bold uppercase tracking-wider text-slate-500">Custodia y ubicación jerárquica</h3>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div class="rounded-lg border border-slate-200 bg-slate-50 p-3">
                <div class="text-[10px] font-semibold uppercase text-slate-500">Custodio actual</div>
                <div class="mt-0.5 font-medium text-slate-900">{{ formatCustodian(detailAsset) }}</div>
              </div>
              <div class="rounded-lg border border-slate-200 bg-slate-50 p-3">
                <div class="text-[10px] font-semibold uppercase text-slate-500">Departamento / Ubicación</div>
                <div class="mt-0.5 font-medium text-slate-900">{{ formatDepartment(detailAsset) }}</div>
              </div>
              <div class="sm:col-span-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
                <div class="text-[10px] font-semibold uppercase text-slate-500">Jerarquía EOD / Área / Departamento</div>
                <div class="mt-0.5 font-medium text-slate-900">{{ formatHierarchy(detailAsset) }}</div>
              </div>
            </div>
          </section>

          <section class="space-y-2">
            <h3 class="text-[11px] font-bold uppercase tracking-wider text-slate-500">Valores y registro ESBYE</h3>
            <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div class="rounded-lg border border-slate-200 bg-slate-50 p-3">
                <div class="text-[10px] font-semibold uppercase text-slate-500">Precio ingreso (price_in)</div>
                <div class="mt-0.5 font-semibold text-slate-900">{{ formatMoney(detailAsset.price_in) }}</div>
              </div>
              <div class="rounded-lg border border-slate-200 bg-slate-50 p-3">
                <div class="text-[10px] font-semibold uppercase text-slate-500">Precio egreso (price_out)</div>
                <div class="mt-0.5 font-semibold text-slate-900">{{ formatMoney(detailAsset.price_out) }}</div>
              </div>
              <div class="rounded-lg border border-slate-200 bg-slate-50 p-3">
                <div class="text-[10px] font-semibold uppercase text-slate-500">Referencia ESBYE</div>
                <div class="mt-0.5 font-mono text-slate-900">
                  {{ detailAsset.esbye_reference || (isRegisteredEsbye(detailAsset) ? 'Registrado' : 'Sin referencia') }}
                </div>
              </div>
            </div>
          </section>

          <section class="space-y-2">
            <h3 class="text-[11px] font-bold uppercase tracking-wider text-slate-500">Observaciones y auditoría</h3>
            <div class="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <div class="text-[10px] font-semibold uppercase text-slate-500">Notas / Observaciones</div>
              <div class="mt-0.5 whitespace-pre-wrap text-slate-800">{{ detailAsset.notes || 'Sin observaciones.' }}</div>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div class="rounded-lg border border-slate-200 bg-slate-50 p-3">
                <div class="text-[10px] font-semibold uppercase text-slate-500">Creado</div>
                <div class="mt-0.5 text-slate-800">{{ formatDateTime(detailAsset.created_at) }}</div>
              </div>
              <div class="rounded-lg border border-slate-200 bg-slate-50 p-3">
                <div class="text-[10px] font-semibold uppercase text-slate-500">Última actualización</div>
                <div class="mt-0.5 text-slate-800">{{ formatDateTime(detailAsset.updated_at) }}</div>
              </div>
            </div>

            <div class="pt-1">
              <div class="text-[10px] font-semibold uppercase text-slate-500 mb-1.5">Historial de auditoría</div>
              <div v-if="!detailAudits.length" class="rounded-lg border border-slate-100 bg-slate-50 p-3 text-slate-400">
                Sin registros de auditoría.
              </div>
              <ul v-else class="space-y-1 max-h-40 overflow-y-auto">
                <li
                  v-for="(a, idx) in detailAudits"
                  :key="idx"
                  class="p-2 rounded bg-slate-50 border border-slate-100 text-slate-700"
                >
                  {{ a.field || a.event || 'Cambio' }}
                  <span v-if="a.old_value || a.new_value" class="text-slate-500">
                    ({{ a.old_value || '-' }} → {{ a.new_value || '-' }})
                  </span>
                  — {{ formatDateTime(a.created_at) }}
                </li>
              </ul>
            </div>
          </section>
        </div>

        <div class="flex justify-end gap-2 border-t border-slate-200 bg-slate-50 px-6 py-3">
          <button
            type="button"
            @click="closeDetailModal"
            class="px-4 py-2 rounded-lg bg-slate-900 text-white font-semibold hover:bg-slate-800"
          >
            Cerrar
          </button>
        </div>
      </div>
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