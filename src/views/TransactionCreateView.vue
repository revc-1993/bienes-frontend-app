<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import api from '../api/axios'

const route = useRoute()
const router = useRouter()

const MODES = [
  { key: 'ingreso', label: 'Ingreso (nuevo)' },
  { key: 'ajuste', label: 'Ajuste' },
  { key: 'encargo', label: 'Encargo' },
  { key: 'descargo', label: 'Descargo' },
  { key: 'cambio_custodio', label: 'Cambio de custodio' },
  { key: 'characteristics', label: 'Cambio de características' },
]

const mode = ref('ingreso')
const submitting = ref(false)
const error = ref('')
const success = ref('')

// Catálogos
const employees = ref([])
const productSearch = ref('')
const products = ref([])
const loadingProducts = ref(false)
const selectedProductIds = ref([])
const selectedProductsMap = ref({})

// Cabecera común
const form = ref({
  transaction_date: new Date().toISOString().slice(0, 10),
  reason: '',
  notes: '',
  origin_employee_id: '',
  destination_employee_id: '',
  origin_department_id: '',
  destination_department_id: '',
  // Ingreso / ajuste
  category_id: '',
  status_id: '',
  esbye_code: '',
  description: '',
  price_in: '',
  brand: '',
  model: '',
  serial_number: '',
  color: '',
  condition: 'BUENO',
})

// Características para modo `characteristics`
const charForm = ref({
  brand: '',
  model: '',
  serial_number: '',
  color: '',
  condition: 'BUENO',
  notes: '',
})

const isCharacteristics = computed(() => mode.value === 'characteristics')
const showCustodianFields = computed(() =>
  ['encargo', 'descargo', 'cambio_custodio'].includes(mode.value)
)

const selectedAssets = computed(() =>
  selectedProductIds.value
    .map((id) => selectedProductsMap.value[id] || products.value.find((p) => p.id === id))
    .filter(Boolean)
)

const primaryAsset = computed(() => selectedAssets.value[0] || null)

const formatEmployee = (emp) => {
  if (!emp) return 'Sin asignar'
  const fullName = [emp.name, emp.lastname].filter(Boolean).join(' ').trim() || emp.full_name || 'Funcionario'
  return emp.ci ? `${fullName} (${emp.ci})` : fullName
}

const formatCustodian = (item) => {
  const emp = item?.current_employee || item?.employee || item?.custodian
  return emp ? formatEmployee(emp) : 'Sin asignar'
}

const formatDepartment = (item) => {
  const dept = item?.current_department || item?.department || item?.current_employee?.department
  if (!dept) return 'Sin departamento'
  return [dept.name, dept.location].filter(Boolean).join(' — ') || 'Sin departamento'
}

const hydrateCharFormFromAsset = (asset) => {
  charForm.value = {
    brand: asset?.brand ?? '',
    model: asset?.model ?? '',
    serial_number: asset?.serial_number ?? '',
    color: asset?.color ?? '',
    condition: asset?.condition ?? 'BUENO',
    notes: '',
  }
}

watch(primaryAsset, (asset, prev) => {
  if (isCharacteristics.value && asset && asset.id !== prev?.id) {
    hydrateCharFormFromAsset(asset)
  }
})

watch(mode, (newMode) => {
  error.value = ''
  success.value = ''

  if (newMode === 'characteristics') {
    selectedProductIds.value = selectedProductIds.value.slice(0, 1)
    if (primaryAsset.value) {
      hydrateCharFormFromAsset(primaryAsset.value)
    }
  }
})

const changedCharacteristics = computed(() => {
  const asset = primaryAsset.value
  if (!asset) return []

  const fields = [
    ['brand', 'Marca'],
    ['model', 'Modelo'],
    ['serial_number', 'N° Serie'],
    ['color', 'Color'],
    ['condition', 'Condición'],
  ]

  return fields
    .filter(([key]) => String(charForm.value[key] ?? '').trim() !== String(asset[key] ?? '').trim())
    .map(([key, label]) => ({
      key,
      label,
      from: asset[key] || '-',
      to: String(charForm.value[key] ?? '').trim() || '-',
    }))
})

const fetchEmployees = async () => {
  try {
    const { data } = await api.get('/catalogs/employees', { params: { per_page: 200 } })
    employees.value = Array.isArray(data?.data) ? data.data : (Array.isArray(data) ? data : [])
  } catch {
    employees.value = []
  }
}

const fetchProducts = async () => {
  loadingProducts.value = true
  try {
    const params = { per_page: 25, only_active: 1 }
    if (productSearch.value.trim()) params.search = productSearch.value.trim()
    const { data } = await api.get('/products', { params })
    const list = Array.isArray(data?.data) ? data.data : []
    products.value = list
    for (const item of list) {
      selectedProductsMap.value[item.id] = { ...selectedProductsMap.value[item.id], ...item }
    }
  } catch (e) {
    error.value = e.response?.data?.message || 'No se pudieron cargar los bienes.'
  } finally {
    loadingProducts.value = false
  }
}

const loadInitialProductFromQuery = async (productId) => {
  const id = Number(productId)
  if (!id) return
  try {
    const { data } = await api.get(`/products/${id}`)
    const asset = data?.data && typeof data.data === 'object' ? data.data : data
    if (asset?.id) {
      selectedProductsMap.value[asset.id] = asset
      selectedProductIds.value = [asset.id]
      hydrateCharFormFromAsset(asset)
    }
  } catch {
    // Si no existe, se ignora y el usuario puede buscarlo
  }
}

const toggleProductSelection = (asset) => {
  selectedProductsMap.value[asset.id] = { ...selectedProductsMap.value[asset.id], ...asset }

  if (isCharacteristics.value) {
    selectedProductIds.value = selectedProductIds.value[0] === asset.id ? [] : [asset.id]
    if (selectedProductIds.value.length === 1) {
      hydrateCharFormFromAsset(asset)
    }
    return
  }

  const idx = selectedProductIds.value.indexOf(asset.id)
  if (idx >= 0) {
    selectedProductIds.value.splice(idx, 1)
  } else {
    selectedProductIds.value.push(asset.id)
  }
}

const buildCharacteristicsPayload = () => {
  const payload = {}
  const asset = primaryAsset.value

  for (const key of ['brand', 'model', 'serial_number', 'color', 'condition']) {
    const val = String(charForm.value[key] ?? '').trim()
    const current = String(asset?.[key] ?? '').trim()
    if (val !== '' && val !== current) {
      payload[key] = val
    }
  }

  if (String(charForm.value.notes ?? '').trim() !== '') {
    payload.notes = String(charForm.value.notes).trim()
  }

  return payload
}

const submitTransaction = async () => {
  error.value = ''
  success.value = ''

  if (!form.value.reason.trim()) {
    error.value = 'El motivo (reason) es obligatorio.'
    return
  }

  if (mode.value === 'characteristics') {
    if (!primaryAsset.value) {
      error.value = 'Debes seleccionar exactamente 1 bien para cambiar sus características.'
      return
    }

    const characteristics = buildCharacteristicsPayload()
    if (!Object.keys(characteristics).length) {
      error.value = 'Modifica al menos una característica o agrega observaciones antes de registrar.'
      return
    }

    submitting.value = true
    try {
      const payload = {
        transaction_date: form.value.transaction_date,
        reason: form.value.reason.trim(),
        notes: form.value.notes.trim() || null,
        product_ids: [primaryAsset.value.id],
        characteristics,
      }

      const { data } = await api.post('/transactions/cambio-caracteristicas', payload)
      success.value = data?.message || 'Cambio de características registrado correctamente.'
      setTimeout(() => router.push('/transactions'), 700)
    } catch (e) {
      error.value = e.response?.data?.message || 'No se pudo registrar la transacción.'
    } finally {
      submitting.value = false
    }
    return
  }

  if (!selectedProductIds.value.length && mode.value !== 'ingreso') {
    error.value = 'Selecciona al menos un bien.'
    return
  }

  submitting.value = true
  try {
    if (mode.value === 'encargo') {
      const { data } = await api.post('/transactions/encargos', {
        transaction_date: form.value.transaction_date,
        reason: form.value.reason.trim(),
        notes: form.value.notes.trim() || null,
        origin_employee_id: form.value.origin_employee_id || null,
        destination_employee_id: form.value.destination_employee_id || null,
        product_ids: selectedProductIds.value,
      })
      success.value = data?.message || 'Encargo registrado correctamente.'
    } else if (mode.value === 'descargo') {
      const { data } = await api.post('/transactions/descargos', {
        transaction_date: form.value.transaction_date,
        reason: form.value.reason.trim(),
        notes: form.value.notes.trim() || null,
        origin_employee_id: form.value.origin_employee_id || null,
        product_ids: selectedProductIds.value,
      })
      success.value = data?.message || 'Descargo registrado correctamente.'
    } else if (mode.value === 'cambio_custodio') {
      const { data } = await api.post('/transactions/cambios-custodio', {
        transaction_date: form.value.transaction_date,
        reason: form.value.reason.trim(),
        notes: form.value.notes.trim() || null,
        origin_employee_id: form.value.origin_employee_id || null,
        destination_employee_id: form.value.destination_employee_id || null,
        product_ids: selectedProductIds.value,
      })
      success.value = data?.message || 'Cambio de custodio registrado correctamente.'
    } else if (mode.value === 'ajuste') {
      const { data } = await api.post('/transactions/ajustes', {
        transaction_date: form.value.transaction_date,
        reason: form.value.reason.trim(),
        notes: form.value.notes.trim() || null,
        product_ids: selectedProductIds.value,
      })
      success.value = data?.message || 'Ajuste registrado correctamente.'
    } else {
      const { data } = await api.post('/transactions/ingresos', {
        transaction_date: form.value.transaction_date,
        reason: form.value.reason.trim(),
        notes: form.value.notes.trim() || null,
        destination_employee_id: form.value.destination_employee_id || null,
        esbye_code: form.value.esbye_code.trim() || null,
        description: form.value.description.trim() || null,
        price_in: form.value.price_in || null,
        brand: form.value.brand.trim() || null,
        model: form.value.model.trim() || null,
        serial_number: form.value.serial_number.trim() || null,
        color: form.value.color.trim() || null,
        condition: form.value.condition,
      })
      success.value = data?.message || 'Ingreso registrado correctamente.'
    }

    setTimeout(() => router.push('/transactions'), 700)
  } catch (e) {
    error.value = e.response?.data?.message || 'No se pudo registrar la transacción.'
  } finally {
    submitting.value = false
  }
}

onMounted(async () => {
  const queryType = String(route.query.type || route.query.mode || '').toLowerCase()
  if (MODES.some((m) => m.key === queryType)) {
    mode.value = queryType
  }

  await Promise.all([fetchEmployees(), fetchProducts()])

  if (route.query.product_id) {
    await loadInitialProductFromQuery(route.query.product_id)
  }
})
</script>

<template>
  <div class="space-y-4">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 class="text-lg font-bold text-slate-900">Nueva Transacción</h1>
        <p class="text-xs text-slate-500">
          {{
            isCharacteristics
              ? 'Actualización de características de 1 solo bien (sin modificar custodios)'
              : 'Formulario dedicado para registro de movimientos y selección de bienes'
          }}
        </p>
      </div>
      <button
        type="button"
        @click="router.push('/transactions')"
        class="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
      >
        ← Volver al historial
      </button>
    </div>

    <!-- Selector de modo -->
    <div class="flex flex-wrap gap-2">
      <button
        v-for="m in MODES"
        :key="m.key"
        type="button"
        @click="mode = m.key"
        class="rounded-lg px-3 py-1.5 text-xs font-semibold border transition"
        :class="
          mode === m.key
            ? 'bg-indigo-600 text-white border-indigo-600'
            : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
        "
      >
        {{ m.label }}
      </button>
    </div>

    <div v-if="error" class="rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-xs text-red-700">
      {{ error }}
    </div>
    <div v-if="success" class="rounded-lg bg-emerald-50 border border-emerald-200 px-4 py-3 text-xs text-emerald-800">
      {{ success }}
    </div>

    <div class="bg-white rounded-xl border border-slate-200 p-5 space-y-5">
      <!-- Datos generales -->
      <div class="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
        <div>
          <label class="block font-semibold text-slate-700 mb-1">Fecha de transacción</label>
          <input
            v-model="form.transaction_date"
            type="date"
            class="w-full rounded-lg border border-slate-300 px-3 py-2"
          />
        </div>
        <div>
          <label class="block font-semibold text-slate-700 mb-1">Motivo (reason)</label>
          <input
            v-model="form.reason"
            type="text"
            placeholder="Ej. Corrección de serie o condición por acta"
            class="w-full rounded-lg border border-slate-300 px-3 py-2"
          />
        </div>
        <div>
          <label class="block font-semibold text-slate-700 mb-1">Notas (notes)</label>
          <input
            v-model="form.notes"
            type="text"
            placeholder="Observaciones adicionales"
            class="w-full rounded-lg border border-slate-300 px-3 py-2"
          />
        </div>
      </div>

      <!-- Custodios solo cuando aplica (NO en characteristics) -->
      <div v-if="showCustodianFields" class="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
        <div v-if="mode !== 'encargo'">
          <label class="block font-semibold text-slate-700 mb-1">Custodio origen / entrega</label>
          <select
            v-model="form.origin_employee_id"
            class="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white"
          >
            <option value="">— Seleccionar funcionario —</option>
            <option v-for="emp in employees" :key="emp.id" :value="emp.id">
              {{ formatEmployee(emp) }}
            </option>
          </select>
        </div>
        <div v-if="mode !== 'descargo'">
          <label class="block font-semibold text-slate-700 mb-1">Custodio destino / recibe</label>
          <select
            v-model="form.destination_employee_id"
            class="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white"
          >
            <option value="">— Seleccionar funcionario —</option>
            <option v-for="emp in employees" :key="emp.id" :value="emp.id">
              {{ formatEmployee(emp) }}
            </option>
          </select>
        </div>
      </div>

      <!-- Campos de ingreso -->
      <div v-if="mode === 'ingreso'" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
        <input v-model="form.esbye_code" placeholder="Código ESBYE" class="rounded-lg border border-slate-300 px-3 py-2" />
        <input v-model="form.description" placeholder="Descripción del bien" class="rounded-lg border border-slate-300 px-3 py-2 sm:col-span-2" />
        <input v-model="form.price_in" type="number" step="0.01" placeholder="Valor ingreso ($)" class="rounded-lg border border-slate-300 px-3 py-2" />
        <input v-model="form.brand" placeholder="Marca" class="rounded-lg border border-slate-300 px-3 py-2" />
        <input v-model="form.model" placeholder="Modelo" class="rounded-lg border border-slate-300 px-3 py-2" />
        <input v-model="form.serial_number" placeholder="N° Serie" class="rounded-lg border border-slate-300 px-3 py-2" />
        <input v-model="form.color" placeholder="Color" class="rounded-lg border border-slate-300 px-3 py-2" />
      </div>

      <!-- Selector de bienes -->
      <div v-if="mode !== 'ingreso'" class="space-y-2.5">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <label class="text-xs font-semibold text-slate-700">
            {{
              isCharacteristics
                ? 'Busca y selecciona 1 bien para actualizar'
                : 'Busca y selecciona los bienes'
            }}
            <span class="ml-1 text-indigo-700">
              ({{ isCharacteristics ? (primaryAsset ? '1 seleccionado' : '0 seleccionados') : `${selectedProductIds.length} seleccionados` }})
            </span>
          </label>
          <div class="flex gap-2">
            <input
              v-model="productSearch"
              type="text"
              @keyup.enter="fetchProducts"
              placeholder="Código ESBYE, serie, marca o modelo..."
              class="rounded-lg border border-slate-300 px-3 py-1.5 text-xs w-64"
            />
            <button
              type="button"
              @click="fetchProducts"
              class="rounded-lg bg-slate-900 text-white px-3 py-1.5 text-xs font-semibold hover:bg-slate-800"
            >
              Buscar
            </button>
          </div>
        </div>

        <div class="max-h-56 overflow-y-auto rounded-lg border border-slate-200 divide-y divide-slate-100 text-xs">
          <div v-if="loadingProducts" class="p-4 text-center text-slate-400">Buscando bienes...</div>
          <div v-else-if="!products.length" class="p-4 text-center text-slate-400">Sin bienes encontrados.</div>
          <label
            v-for="asset in products"
            :key="asset.id"
            class="flex items-center justify-between gap-3 p-3 cursor-pointer hover:bg-slate-50"
            :class="isCharacteristics && primaryAsset?.id === asset.id ? 'bg-indigo-50/70' : ''"
          >
            <div class="flex items-start gap-2.5">
              <input
                :type="isCharacteristics ? 'radio' : 'checkbox'"
                :name="isCharacteristics ? 'characteristic_asset' : undefined"
                :checked="isCharacteristics ? primaryAsset?.id === asset.id : selectedProductIds.includes(asset.id)"
                @change="toggleProductSelection(asset)"
                class="mt-0.5 border-slate-300 text-indigo-600"
              />
              <div>
                <div class="font-semibold text-slate-900">
                  <span class="font-mono text-indigo-700 mr-1.5">{{ asset.esbye_code || `#${asset.id}` }}</span>
                  {{ asset.description }}
                </div>
                <div class="text-[11px] text-slate-500">
                  {{ [asset.serial_number, asset.brand, asset.model, asset.color, asset.condition].filter(Boolean).join(' · ') || '-' }}
                </div>
              </div>
            </div>
            <div class="text-right text-[11px] text-slate-600 shrink-0">
              <div>{{ formatCustodian(asset) }}</div>
              <div class="text-slate-400">{{ formatDepartment(asset) }}</div>
            </div>
          </label>
        </div>
      </div>

      <!-- Panel dedicado: CAMBIO DE CARACTERÍSTICAS (1 solo bien) -->
      <section
        v-if="isCharacteristics"
        class="rounded-xl border border-indigo-200 bg-indigo-50/40 p-4 space-y-4 text-xs"
      >
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 class="text-sm font-bold text-slate-900">Características a actualizar</h2>
            <p class="text-[11px] text-slate-600">
              Edición restringida a un solo bien; los custodios actuales no se modifican.
            </p>
          </div>
          <button
            v-if="primaryAsset"
            type="button"
            @click="hydrateCharFormFromAsset(primaryAsset)"
            class="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
          >
            Restablecer valores actuales
          </button>
        </div>

        <div v-if="!primaryAsset" class="rounded-lg border border-dashed border-indigo-300 bg-white p-4 text-center text-slate-500">
          Selecciona un bien de la lista para cargar sus características actuales.
        </div>

        <template v-else>
          <div class="rounded-lg border border-slate-200 bg-white p-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <span class="font-mono font-bold text-indigo-700">{{ primaryAsset.esbye_code }}</span>
              <span class="ml-2 font-semibold text-slate-900">{{ primaryAsset.description }}</span>
            </div>
            <div class="text-[11px] text-slate-500">
              Custodio actual (sin cambios): <strong class="text-slate-700">{{ formatCustodian(primaryAsset) }}</strong>
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <div>
              <label class="block font-semibold text-slate-700 mb-1">Marca</label>
              <input v-model="charForm.brand" class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2" />
            </div>
            <div>
              <label class="block font-semibold text-slate-700 mb-1">Modelo</label>
              <input v-model="charForm.model" class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2" />
            </div>
            <div>
              <label class="block font-semibold text-slate-700 mb-1">N° de Serie</label>
              <input v-model="charForm.serial_number" class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono" />
            </div>
            <div>
              <label class="block font-semibold text-slate-700 mb-1">Color</label>
              <input v-model="charForm.color" class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2" />
            </div>
            <div>
              <label class="block font-semibold text-slate-700 mb-1">Condición</label>
              <select v-model="charForm.condition" class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2">
                <option value="BUENO">BUENO</option>
                <option value="REGULAR">REGULAR</option>
                <option value="MALO">MALO</option>
              </select>
            </div>
            <div>
              <label class="block font-semibold text-slate-700 mb-1">Observaciones del cambio</label>
              <input
                v-model="charForm.notes"
                placeholder="Opcional"
                class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
              />
            </div>
          </div>

          <div v-if="changedCharacteristics.length" class="rounded-lg border border-indigo-200 bg-white p-3">
            <div class="font-semibold text-indigo-900 mb-1.5">
              Cambios detectados ({{ changedCharacteristics.length }})
            </div>
            <ul class="space-y-1 text-slate-700">
              <li v-for="c in changedCharacteristics" :key="c.key">
                <span class="font-semibold">{{ c.label }}:</span>
                <span class="text-slate-500 line-through mr-1">{{ c.from }}</span>
                →
                <span class="font-semibold text-indigo-700 ml-1">{{ c.to }}</span>
              </li>
            </ul>
          </div>
        </template>
      </section>

      <!-- Acciones -->
      <div class="flex justify-end gap-2 pt-2 border-t border-slate-100">
        <button
          type="button"
          @click="router.push('/transactions')"
          class="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          Cancelar
        </button>
        <button
          type="button"
          :disabled="submitting"
          @click="submitTransaction"
          class="rounded-lg bg-indigo-600 px-5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
        >
          {{ submitting ? 'Registrando...' : 'Registrar Transacción' }}
        </button>
      </div>
    </div>
  </div>
</template>