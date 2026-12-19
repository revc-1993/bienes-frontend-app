<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import api from '../api/axios'
import TablePagination from '../components/TablePagination.vue'

const route = useRoute()

const sections = [
  { key: 'locations', label: 'EOD / Áreas / Deptos' },
  { key: 'employees', label: 'Personal' },
  { key: 'categories', label: 'Categorías' },
  { key: 'statuses', label: 'Estados' },
]

const activeTab = ref('locations')
const subEntity = ref('eods') // eods | areas | departments

const items = ref([])
const eods = ref([])
const areas = ref([])
const departments = ref([])
const loading = ref(false)
const error = ref('')
const success = ref('')

const pagination = ref({
  current_page: 1,
  last_page: 1,
  per_page: 25,
  total: 0,
  from: 0,
  to: 0,
})

// Modal CRUD
const showModal = ref(false)
const editingId = ref(null)
const form = ref({})

const areaLevelTypes = [
  { value: 'Sede', label: 'Sede' },
  { value: 'OT', label: 'OT (Oficina Técnica)' },
  { value: 'CS', label: 'CS (Centro de Salud)' },
]

const endpoint = computed(() => {
  if (activeTab.value === 'locations') return `/catalogs/${subEntity.value}`
  return `/catalogs/${activeTab.value}`
})

const syncFromRoute = () => {
  const sec = route.params.section
  if (sec === 'employees') activeTab.value = 'employees'
  else if (sec === 'categories') activeTab.value = 'categories'
  else if (sec === 'statuses') activeTab.value = 'statuses'
  else activeTab.value = 'locations'
}

const loadHelpers = async () => {
  try {
    const [eodRes, areaRes, deptRes] = await Promise.all([
      api.get('/catalogs/eods', { params: { per_page: 200 } }),
      api.get('/catalogs/areas', { params: { per_page: 200 } }),
      api.get('/catalogs/departments', { params: { per_page: 200 } }),
    ])
    eods.value = eodRes.data.data || eodRes.data || []
    areas.value = areaRes.data.data || areaRes.data || []
    departments.value = deptRes.data.data || deptRes.data || []
  } catch {
    // Ignorado si aún no hay registros
  }
}

const fetchItems = async (targetPage = pagination.value.current_page) => {
  loading.value = true
  error.value = ''
  try {
    const { data } = await api.get(endpoint.value, {
      params: {
        page: targetPage,
        per_page: pagination.value.per_page,
      },
    })
    const list = Array.isArray(data?.data) ? data.data : (Array.isArray(data) ? data : [])
    const meta = data?.meta || data

    items.value = list
    pagination.value = {
      current_page: Number(meta?.current_page ?? targetPage) || 1,
      last_page: Number(meta?.last_page ?? 1) || 1,
      per_page: Number(meta?.per_page ?? pagination.value.per_page) || 25,
      total: Number(meta?.total ?? list.length) || 0,
      from: Number(meta?.from ?? (list.length ? 1 : 0)) || 0,
      to: Number(meta?.to ?? list.length) || 0,
    }
  } catch (e) {
    error.value = e.response?.data?.message || 'No se pudo cargar el catálogo.'
  } finally {
    loading.value = false
  }
}

const onPageChange = (newPage) => fetchItems(newPage)

const onPerPageChange = (newPerPage) => {
  pagination.value.per_page = newPerPage
  fetchItems(1)
}

const openCreate = () => {
  editingId.value = null
  if (activeTab.value === 'locations') {
    if (subEntity.value === 'eods') form.value = { code: '', name: '', is_active: true }
    if (subEntity.value === 'areas') {
      form.value = {
        eod_id: eods.value[0]?.id || '',
        level_type: 'Sede',
        name: '',
        is_active: true,
      }
    }
    if (subEntity.value === 'departments') form.value = { area_id: areas.value[0]?.id || '', name: '', location: '', is_active: true }
  } else if (activeTab.value === 'employees') {
    form.value = { ci: '', name: '', lastname: '', job_title: '', department_id: departments.value[0]?.id || '', is_active: true }
  } else if (activeTab.value === 'statuses') {
    form.value = { name: '', code: '', badge_color: 'indigo', description: '', is_active: true }
  } else {
    form.value = { name: '', description: '', is_active: true }
  }
  showModal.value = true
}

const openEdit = (row) => {
  editingId.value = row.id
  form.value = {
    ...row,
    level_type: row.level_type || 'Sede',
    is_active: row.is_active !== false && row.is_active !== 0 && row.is_active !== '0',
  }
  showModal.value = true
}

const saveItem = async () => {
  error.value = ''
  success.value = ''

  const payload = { ...form.value }
  if (activeTab.value === 'locations' && subEntity.value === 'areas') {
    payload.eod_id = Number(payload.eod_id)
    payload.level_type = (payload.level_type || 'Sede').trim()
    payload.name = (payload.name || '').trim()
    payload.is_active = Boolean(payload.is_active)
  }

  try {
    if (editingId.value) {
      await api.put(`${endpoint.value}/${editingId.value}`, payload)
      success.value = 'Registro actualizado.'
    } else {
      await api.post(endpoint.value, payload)
      success.value = 'Registro creado.'
    }
    showModal.value = false
    await Promise.all([fetchItems(pagination.value.current_page), loadHelpers()])
  } catch (e) {
    const errs = e.response?.data?.errors
    error.value = (errs && Object.values(errs)[0]?.[0]) || e.response?.data?.message || 'Error al guardar.'
  }
}

const removeItem = async (row) => {
  if (row.is_system) return
  error.value = ''
  success.value = ''
  try {
    await api.delete(`${endpoint.value}/${row.id}`)
    success.value = 'Registro eliminado.'
    await Promise.all([fetchItems(pagination.value.current_page), loadHelpers()])
  } catch (e) {
    error.value = e.response?.data?.message || 'No se pudo eliminar el registro.'
  }
}

watch(() => route.params.section, async () => {
  syncFromRoute()
  await fetchItems(1)
})

watch([activeTab, subEntity], async () => {
  await fetchItems(1)
})

onMounted(async () => {
  syncFromRoute()
  await Promise.all([loadHelpers(), fetchItems(1)])
})
</script>

<template>
  <div class="space-y-4">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 class="text-lg font-bold text-slate-900">Catálogos del Sistema</h1>
        <p class="text-xs text-slate-500">Jerarquía EOD → Área → Departamento, personal, categorías y estados</p>
      </div>
      <button
        type="button"
        @click="openCreate"
        class="rounded-lg bg-indigo-600 text-white px-4 py-2 text-xs font-semibold hover:bg-indigo-700"
      >
        + Nuevo registro
      </button>
    </div>

    <div class="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3">
      <button
        v-for="tab in sections"
        :key="tab.key"
        type="button"
        @click="activeTab = tab.key"
        class="px-3 py-1.5 rounded-lg text-xs font-semibold transition"
        :class="activeTab === tab.key ? 'bg-indigo-600 text-white' : 'bg-white text-slate-600 border border-slate-200'"
      >
        {{ tab.label }}
      </button>

      <div v-if="activeTab === 'locations'" class="ml-auto flex items-center gap-1.5 text-xs">
        <button
          v-for="sub in [
            { id: 'eods', label: 'EODs' },
            { id: 'areas', label: 'Áreas' },
            { id: 'departments', label: 'Departamentos' },
          ]"
          :key="sub.id"
          type="button"
          @click="subEntity = sub.id"
          class="px-2.5 py-1 rounded border"
          :class="subEntity === sub.id ? 'bg-slate-800 text-white border-slate-800' : 'bg-white text-slate-600 border-slate-300'"
        >
          {{ sub.label }}
        </button>
      </div>
    </div>

    <div v-if="success" class="p-3 rounded-lg bg-emerald-50 text-emerald-700 text-xs">{{ success }}</div>
    <div v-if="error" class="p-3 rounded-lg bg-red-50 text-red-700 text-xs">{{ error }}</div>

    <div class="bg-white rounded-lg border border-slate-200 overflow-hidden">
      <div class="overflow-x-auto">
        <table class="w-full text-xs text-left">
          <thead class="bg-slate-50 text-slate-600 border-b uppercase text-[10px]">
            <tr>
              <th class="p-3">ID</th>
              <th class="p-3">Nombre / Identificación</th>
              <th class="p-3">Detalle / Jerarquía</th>
              <th class="p-3">Estado</th>
              <th class="p-3 text-right">Acciones</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="loading">
              <td colspan="5" class="p-6 text-center text-slate-400">Cargando registros...</td>
            </tr>
            <tr v-else-if="!items.length">
              <td colspan="5" class="p-6 text-center text-slate-400">Sin registros.</td>
            </tr>
            <tr v-for="row in items" :key="row.id" class="border-b border-slate-100 hover:bg-slate-50">
              <td class="p-3 font-medium">#{{ row.id }}</td>
              <td class="p-3 font-semibold text-slate-900">
                {{ row.full_name || row.name || `${row.name || ''} ${row.lastname || ''}`.trim() }}
              </td>
              <td class="p-3 text-slate-600">
                <template v-if="activeTab === 'employees'">
                  CI: {{ row.ci }} · {{ row.job_title || 'Sin cargo' }} · {{ row.department?.name || '' }}
                </template>
                <template v-else-if="activeTab === 'locations' && subEntity === 'departments'">
                  {{ row.area?.eod?.name || '' }} / {{ row.area?.name || '' }} · {{ row.location || 'Sin ubicación' }}
                </template>
                <template v-else-if="activeTab === 'locations' && subEntity === 'areas'">
                  EOD: {{ row.eod?.name || `#${row.eod_id}` }} · Nivel: {{ row.level_type || 'Sede' }}
                </template>
                <template v-else>
                  {{ row.description || row.code || '-' }}
                </template>
              </td>
              <td class="p-3">
                <span class="px-2 py-0.5 rounded text-[10px] font-semibold"
                  :class="row.is_active !== false ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-700'">
                  {{ row.is_active !== false ? 'Activo' : 'Inactivo' }}
                </span>
              </td>
              <td class="p-3 text-right space-x-1">
                <button type="button" @click="openEdit(row)" class="rounded border border-slate-300 px-2.5 py-1 text-[11px] hover:bg-slate-100">
                  Editar
                </button>
                <button
                  v-if="!row.is_system"
                  type="button"
                  @click="removeItem(row)"
                  class="rounded border border-red-200 text-red-600 px-2.5 py-1 text-[11px] hover:bg-red-50"
                >
                  Eliminar
                </button>
                <span v-else class="text-[10px] text-slate-400 px-1">Sistema</span>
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

    <!-- Modal CRUD -->
    <div v-if="showModal" class="fixed inset-0 bg-slate-900/50 flex items-center justify-center p-4 z-50">
      <form @submit.prevent="saveItem" class="bg-white rounded-xl border border-slate-200 max-w-lg w-full p-6 space-y-3 text-xs">
        <h2 class="text-sm font-bold text-slate-900">{{ editingId ? 'Editar registro' : 'Nuevo registro' }}</h2>

        <template v-if="activeTab === 'locations' && subEntity === 'eods'">
          <input v-model="form.code" required placeholder="Prefijo / Código (ej. DP09)" class="w-full rounded border border-slate-300 px-3 py-2" />
          <input v-model="form.name" required placeholder="Nombre de la EOD" class="w-full rounded border border-slate-300 px-3 py-2" />
        </template>

        <template v-else-if="activeTab === 'locations' && subEntity === 'areas'">
          <select v-model="form.eod_id" required class="w-full rounded border border-slate-300 px-3 py-2">
            <option value="">-- Seleccionar EOD --</option>
            <option v-for="e in eods" :key="e.id" :value="e.id">{{ e.name }}</option>
          </select>
          <select v-model="form.level_type" required class="w-full rounded border border-slate-300 px-3 py-2">
            <option v-for="lvl in areaLevelTypes" :key="lvl.value" :value="lvl.value">
              {{ lvl.label }}
            </option>
          </select>
          <input v-model="form.name" required placeholder="Nombre del área" class="w-full rounded border border-slate-300 px-3 py-2" />
        </template>

        <template v-else-if="activeTab === 'locations' && subEntity === 'departments'">
          <select v-model="form.area_id" required class="w-full rounded border border-slate-300 px-3 py-2">
            <option value="">-- Seleccionar Área --</option>
            <option v-for="a in areas" :key="a.id" :value="a.id">{{ a.name }}</option>
          </select>
          <input v-model="form.name" required placeholder="Nombre del departamento" class="w-full rounded border border-slate-300 px-3 py-2" />
          <input v-model="form.location" placeholder="Ubicación física (ej. Piso 2 - Bodega)" class="w-full rounded border border-slate-300 px-3 py-2" />
        </template>

        <template v-else-if="activeTab === 'employees'">
          <div class="grid grid-cols-2 gap-2">
            <input v-model="form.ci" required placeholder="Cédula (CI)" class="rounded border border-slate-300 px-3 py-2" />
            <select v-model="form.department_id" required class="rounded border border-slate-300 px-3 py-2">
              <option value="">-- Departamento --</option>
              <option v-for="d in departments" :key="d.id" :value="d.id">{{ d.name }}</option>
            </select>
            <input v-model="form.name" required placeholder="Nombres" class="rounded border border-slate-300 px-3 py-2" />
            <input v-model="form.lastname" required placeholder="Apellidos" class="rounded border border-slate-300 px-3 py-2" />
          </div>
          <input v-model="form.job_title" placeholder="Cargo / función" class="w-full rounded border border-slate-300 px-3 py-2" />
        </template>

        <template v-else>
          <input v-model="form.name" required placeholder="Nombre" class="w-full rounded border border-slate-300 px-3 py-2" />
          <input v-model="form.description" placeholder="Descripción" class="w-full rounded border border-slate-300 px-3 py-2" />
        </template>

        <label class="flex items-center gap-2 pt-1">
          <input type="checkbox" v-model="form.is_active" />
          <span>Activo</span>
        </label>

        <div class="flex justify-end gap-2 pt-2">
          <button type="button" @click="showModal = false" class="px-3 py-2 rounded border border-slate-300">Cancelar</button>
          <button type="submit" class="px-4 py-2 rounded bg-indigo-600 text-white font-semibold">Guardar</button>
        </div>
      </form>
    </div>
  </div>
</template>