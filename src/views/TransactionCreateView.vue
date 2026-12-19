<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import api from '../api/axios'

const route = useRoute()
const router = useRouter()

const categories = ref([])
const employees = ref([])
const departments = ref([])

const saving = ref(false)
const error = ref('')
const catalogWarning = ref('')

const modeTabs = [
  { key: 'ingreso', label: 'Ingreso (nuevos)' },
  { key: 'ajuste', label: 'Ajuste' },
  { key: 'encargo', label: 'Encargo' },
  { key: 'descargo', label: 'Descargo' },
  { key: 'cambio_custodio', label: 'Cambio de custodio' },
  { key: 'cambio_caracteristicas', label: 'Cambio de características' },
]

const endpointByMode = {
  ingreso: '/transactions/ingresos',
  ajuste: '/transactions/ajustes',
  encargo: '/transactions/encargos',
  descargo: '/transactions/descargos',
  cambio_custodio: '/transactions/cambios-custodio',
  cambio_caracteristicas: '/transactions/cambio-caracteristicas',
}

const form = ref({
  mode: 'ingreso',
  transaction_date: new Date().toISOString().slice(0, 10),
  origin_employee_id: '',
  destination_employee_id: '',
  previous_employee_id: '',
  new_employee_id: '',
  reason: '',
  notes: '',
  characteristics: {
    brand: '',
    model: '',
    serial_number: '',
    color: '',
    condition: 'BUENO',
    notes: '',
  },
})

const ingresoItems = ref([])

// Búsqueda rápida y selección múltiple para flujos sobre bienes existentes
const assetSearch = ref('')
const assetResults = ref([])
const searchingAssets = ref(false)
const selectedAssets = ref([])

const isIngreso = computed(() => form.value.mode === 'ingreso')
const isAjuste = computed(() => form.value.mode === 'ajuste')
const isEncargo = computed(() => form.value.mode === 'encargo')
const isDescargo = computed(() => form.value.mode === 'descargo')
const isCambioCustodio = computed(() => form.value.mode === 'cambio_custodio')
const isCambioCaracteristicas = computed(() => form.value.mode === 'cambio_caracteristicas')

const requiresActiveAssets = computed(
  () => isAjuste.value || isEncargo.value || isDescargo.value
)

const normalizeList = (res) => {
  const payload = res?.data
  if (Array.isArray(payload)) return payload
  if (Array.isArray(payload?.data)) return payload.data
  if (Array.isArray(payload?.categories)) return payload.categories
  return []
}

const categoryLabel = (c) =>
  c.name || c.title || c.description || c.category_name || `Categoría #${c.id}`

const findEmployee = (id) => {
  if (!id) return null
  return employees.value.find((e) => String(e.id) === String(id)) || null
}

const findDepartmentById = (id) => {
  if (!id) return null
  return departments.value.find((d) => String(d.id) === String(id)) || null
}

const resolveEmployeeDepartment = (employee) => {
  if (!employee) return null
  if (employee.department && typeof employee.department === 'object') {
    return employee.department
  }
  if (employee.current_department && typeof employee.current_department === 'object') {
    return employee.current_department
  }
  const deptId = employee.department_id ?? employee.current_department_id
  return findDepartmentById(deptId)
}

const formatDepartmentLocation = (dept) => {
  if (!dept) return 'Sin departamento asignado'
  const parts = [dept.name, dept.location].filter(Boolean)
  return parts.length ? parts.join(' — ') : 'Sin ubicación'
}

const originEmployee = computed(() => findEmployee(form.value.origin_employee_id))
const destinationEmployee = computed(() => findEmployee(form.value.destination_employee_id))
const previousEmployee = computed(() => findEmployee(form.value.previous_employee_id))
const newEmployee = computed(() => findEmployee(form.value.new_employee_id))

const originDepartment = computed(() => {
  if (isCambioCustodio.value) {
    return resolveEmployeeDepartment(previousEmployee.value)
  }
  return resolveEmployeeDepartment(originEmployee.value)
})

const destinationDepartment = computed(() => {
  if (isCambioCustodio.value) {
    return resolveEmployeeDepartment(newEmployee.value)
  }
  return resolveEmployeeDepartment(destinationEmployee.value)
})

const formatEmployee = (emp) => {
  if (!emp) return '-'
  const fullName = [emp.name, emp.lastname].filter(Boolean).join(' ').trim() || emp.full_name || ''
  return emp.ci ? `${fullName || 'Funcionario'} (${emp.ci})` : (fullName || '-')
}

const findAssetManagerFallback = () => {
  return (
    employees.value.find((e) => {
      const text = `${e.position || ''} ${e.role || ''} ${e.cargo || ''} ${e.department?.name || ''}`.toLowerCase()
      return text.includes('activo') && (text.includes('responsable') || text.includes('jefe') || text.includes('provincial'))
    }) || null
  )
}

const extractCurrentCustodian = (product) => {
  if (!product) return null

  const embedded =
    product.current_employee ||
    product.employee ||
    product.custodian ||
    product.current_custodian ||
    null

  if (embedded?.id) {
    return findEmployee(embedded.id) || embedded
  }

  const empId =
    product.current_employee_id ??
    product.employee_id ??
    product.custodian_id ??
    null

  return findEmployee(empId)
}

const getCustodianId = (product) => {
  if (!product) return null
  const cust = extractCurrentCustodian(product)
  return (
    cust?.id ??
    product.current_employee_id ??
    product.employee_id ??
    product.custodian_id ??
    product.current_custodian_id ??
    null
  )
}

const isProductActive = (product) => {
  if (!product) return false

  if (product.is_active === false || product.is_active === 0 || product.is_active === '0') {
    return false
  }

  const statusText = String(
    product.status?.key ||
    product.status?.name ||
    product.status_key ||
    product.status ||
    ''
  ).toLowerCase()

  if (
    statusText.includes('inactiv') ||
    statusText.includes('baja') ||
    statusText.includes('descarg') ||
    statusText.includes('eliminad')
  ) {
    return false
  }

  return true
}

const hasActiveCustodian = (product) => {
  if (!product) return false
  return Boolean(getCustodianId(product))
}

const hasDescargableCustodian = (product) => hasActiveCustodian(product)

const descargoCustodianIds = computed(() => {
  const ids = selectedAssets.value
    .map((p) => getCustodianId(p))
    .filter((id) => id !== null && id !== undefined && id !== '')
  return Array.from(new Set(ids.map((id) => String(id))))
})

const hasMixedDescargoCustodians = computed(() => {
  if (!isDescargo.value || !selectedAssets.value.length) return false
  if (descargoCustodianIds.value.length !== 1) return true
  const commonId = descargoCustodianIds.value[0]
  return selectedAssets.value.some((p) => String(getCustodianId(p)) !== commonId)
})

const cambioCustodianIds = computed(() => {
  const ids = selectedAssets.value
    .map((p) => getCustodianId(p))
    .filter((id) => id !== null && id !== undefined && id !== '')
  return Array.from(new Set(ids.map((id) => String(id))))
})

const hasMixedCambioCustodians = computed(() => {
  if (!isCambioCustodio.value || !selectedAssets.value.length) return false
  if (cambioCustodianIds.value.length !== 1) return true
  const commonId = cambioCustodianIds.value[0]
  return selectedAssets.value.some((p) => String(getCustodianId(p)) !== commonId)
})

const visibleAssetResults = computed(() => {
  if (!requiresActiveAssets.value) return assetResults.value
  return assetResults.value.filter(isProductActive)
})

const syncOriginFromSelection = () => {
  if (isCambioCustodio.value) {
    if (selectedAssets.value.length && !hasMixedCambioCustodians.value) {
      form.value.previous_employee_id = cambioCustodianIds.value[0]
    } else if (!selectedAssets.value.length) {
      form.value.previous_employee_id = ''
    }
    return
  }

  if (isDescargo.value) {
    if (selectedAssets.value.length && !hasMixedDescargoCustodians.value) {
      form.value.origin_employee_id = descargoCustodianIds.value[0]
    } else if (!selectedAssets.value.length) {
      form.value.origin_employee_id = ''
    }
    return
  }

  if (!isEncargo.value) return

  if (!selectedAssets.value.length) {
    form.value.origin_employee_id = ''
    return
  }

  const custodians = selectedAssets.value.map(extractCurrentCustodian).filter(Boolean)
  const first = custodians[0] || findAssetManagerFallback()

  form.value.origin_employee_id = first?.id ?? ''
}

const originCustodianConflict = computed(() => {
  if (!isEncargo.value || selectedAssets.value.length < 2) return false
  const ids = new Set(
    selectedAssets.value
      .map((p) => getCustodianId(p))
      .filter((id) => id !== undefined && id !== null)
  )
  return ids.size > 1
})

const encargoBlockedAssets = computed(() => {
  if (!isEncargo.value) return []
  return selectedAssets.value.filter((p) => !isProductActive(p) || hasActiveCustodian(p))
})

const descargoBlockedAssets = computed(() => {
  if (!isDescargo.value) return []
  return selectedAssets.value.filter((p) => !isProductActive(p) || !hasDescargableCustodian(p))
})

const ajusteBlockedAssets = computed(() => {
  if (!isAjuste.value) return []
  return selectedAssets.value.filter((p) => !isProductActive(p))
})

const loadCatalogs = async () => {
  catalogWarning.value = ''

  const [catRes, empRes, deptRes] = await Promise.all([
    api.get('/catalogs/categories', { params: { per_page: 200 } }).catch(() => ({ data: [] })),
    api.get('/catalogs/employees', { params: { per_page: 200 } }).catch(() => ({ data: [] })),
    api.get('/catalogs/departments', { params: { per_page: 200 } }).catch(() => null),
  ])

  categories.value = normalizeList(catRes)
  employees.value = normalizeList(empRes)

  const deptList = deptRes ? normalizeList(deptRes) : []
  if (deptList.length) {
    departments.value = deptList
  } else {
    const map = new Map()
    for (const emp of employees.value) {
      const dept = emp.department || emp.current_department
      if (dept?.id && !map.has(dept.id)) {
        map.set(dept.id, dept)
      }
    }
    departments.value = Array.from(map.values())
  }

  if (!categories.value.length) {
    catalogWarning.value = 'No se cargaron categorías desde /catalogs/categories.'
  }

  const defaultCatId = categories.value[0]?.id ?? ''
  if (defaultCatId) {
    for (const row of ingresoItems.value) {
      if (!row.category_id) row.category_id = defaultCatId
    }
  }

  syncOriginFromSelection()
}

const addIngresoItem = () => {
  ingresoItems.value.push({
    category_id: categories.value[0]?.id || '',
    esbye_code: '',
    description: '',
    serial_number: '',
    brand: '',
    model: '',
    color: '',
    condition: 'BUENO',
    price_in: 0,
    notes: '',
  })
}

const removeIngresoItem = (idx) => {
  ingresoItems.value.splice(idx, 1)
}

const searchProducts = async () => {
  searchingAssets.value = true
  try {
    const params = {
      search: assetSearch.value.trim(),
      per_page: 30,
    }
    if (requiresActiveAssets.value) {
      params.only_active = 1
    }

    const { data } = await api.get('/products', { params })
    assetResults.value = data.data || []
  } finally {
    searchingAssets.value = false
  }
}

const isSelected = (id) => selectedAssets.value.some((p) => p.id === id)

const isAssetDisabled = (product) => {
  if (isAjuste.value) return !isProductActive(product)
  if (isEncargo.value) return !isProductActive(product) || hasActiveCustodian(product)
  if (isDescargo.value) {
    if (!isProductActive(product) || !hasDescargableCustodian(product)) return true
    const custId = getCustodianId(product)
    if (selectedAssets.value.length && descargoCustodianIds.value.length === 1) {
      return String(custId) !== descargoCustodianIds.value[0]
    }
    return false
  }
  if (isCambioCustodio.value) {
    const custId = getCustodianId(product)
    if (!custId) return true
    if (selectedAssets.value.length && cambioCustodianIds.value.length === 1) {
      return String(custId) !== cambioCustodianIds.value[0]
    }
  }
  return false
}

const toggleAsset = (product) => {
  if (isSelected(product.id)) {
    selectedAssets.value = selectedAssets.value.filter((p) => p.id !== product.id)
    error.value = ''
    syncOriginFromSelection()
    return
  }

  if (isAjuste.value && !isProductActive(product)) {
    error.value = `El bien ${product.esbye_code || product.code || product.id} está inactivo y no puede ajustarse.`
    return
  }

  if (isEncargo.value && !isProductActive(product)) {
    error.value = `El bien ${product.esbye_code || product.code || product.id} está inactivo y no puede encargarse.`
    return
  }

  if (isEncargo.value && hasActiveCustodian(product)) {
    const cust = extractCurrentCustodian(product)
    const custLabel = cust ? formatEmployee(cust) : 'otro funcionario'
    error.value = `No se puede encargar el bien ${product.esbye_code || product.code || product.id}: ya tiene custodio activo (${custLabel}). Usa Cambio de custodio o Descargo.`
    return
  }

  if (isDescargo.value && !isProductActive(product)) {
    error.value = `El bien ${product.esbye_code || product.code || product.id} está inactivo y no puede descargarse.`
    return
  }

  if (isDescargo.value && !hasDescargableCustodian(product)) {
    error.value = `El bien ${product.esbye_code || product.code || product.id} no tiene un custodio activo para descargar.`
    return
  }

  if (isDescargo.value) {
    const custId = getCustodianId(product)
    if (
      selectedAssets.value.length &&
      descargoCustodianIds.value.length === 1 &&
      String(custId) !== descargoCustodianIds.value[0]
    ) {
      error.value = 'Todos los bienes en un Descargo deben pertenecer al mismo custodio actual.'
      return
    }
  }

  if (isCambioCustodio.value) {
    const custId = getCustodianId(product)
    if (!custId) {
      error.value = `El bien ${product.esbye_code || product.code || product.id} no tiene custodio actual para cambio de custodio.`
      return
    }
    if (
      selectedAssets.value.length &&
      cambioCustodianIds.value.length === 1 &&
      String(custId) !== cambioCustodianIds.value[0]
    ) {
      error.value = 'Todos los bienes en un Cambio de custodio deben pertenecer al mismo custodio actual.'
      return
    }
  }

  error.value = ''
  selectedAssets.value.push(product)
  syncOriginFromSelection()
}

const buildPayload = () => {
  const base = {
    transaction_date: form.value.transaction_date,
    reason: form.value.reason,
    notes: form.value.notes || null,
    origin_department_id: originDepartment.value?.id ?? null,
    destination_department_id: destinationDepartment.value?.id ?? null,
  }

  if (form.value.mode === 'ingreso') {
    return {
      ...base,
      origin_employee_id: form.value.origin_employee_id || null,
      destination_employee_id: form.value.destination_employee_id || null,
      items: ingresoItems.value,
    }
  }

  const productIds = selectedAssets.value.map((p) => p.id)

  if (form.value.mode === 'descargo') {
    return {
      ...base,
      origin_employee_id: form.value.origin_employee_id || null,
      destination_employee_id: null,
      product_ids: productIds,
    }
  }

  if (form.value.mode === 'cambio_custodio') {
    return {
      ...base,
      previous_employee_id: form.value.previous_employee_id || null,
      new_employee_id: form.value.new_employee_id || null,
      product_ids: productIds,
      implicit_movements: ['descargo_anterior', 'encargo_nuevo'],
    }
  }

  if (form.value.mode === 'cambio_caracteristicas') {
    const cleanChars = Object.fromEntries(
      Object.entries(form.value.characteristics || {}).filter(
        ([, v]) => v !== '' && v !== null && v !== undefined
      )
    )
    return {
      ...base,
      origin_employee_id: form.value.origin_employee_id || null,
      destination_employee_id: form.value.destination_employee_id || null,
      product_ids: productIds,
      characteristics: cleanChars,
    }
  }

  return {
    ...base,
    origin_employee_id: form.value.origin_employee_id || null,
    destination_employee_id: form.value.destination_employee_id || null,
    product_ids: productIds,
  }
}

const submit = async () => {
  error.value = ''

  if (!isIngreso.value && !selectedAssets.value.length) {
    error.value = 'Selecciona al menos un bien de la búsqueda.'
    return
  }

  if (isAjuste.value && ajusteBlockedAssets.value.length) {
    error.value = 'Solo se pueden ajustar bienes en estado activo.'
    return
  }

  if (isEncargo.value && encargoBlockedAssets.value.length) {
    error.value = 'Solo se pueden encargar bienes activos sin custodio activo. Retira los bienes no válidos o usa Cambio de custodio.'
    return
  }

  if (isDescargo.value) {
    if (descargoBlockedAssets.value.length) {
      error.value = 'Solo se pueden descargar bienes activos que tengan un custodio activo asignado.'
      return
    }
    if (hasMixedDescargoCustodians.value) {
      error.value = 'No se puede ejecutar Descargo: todos los bienes seleccionados deben pertenecer al mismo custodio actual.'
      return
    }
  }

  if (isCambioCustodio.value) {
    if (hasMixedCambioCustodians.value) {
      error.value = 'No se puede ejecutar Cambio de custodio: todos los bienes seleccionados deben pertenecer al mismo custodio actual.'
      return
    }
    if (
      form.value.previous_employee_id &&
      form.value.new_employee_id &&
      String(form.value.previous_employee_id) === String(form.value.new_employee_id)
    ) {
      error.value = 'El nuevo custodio debe ser distinto al custodio anterior.'
      return
    }
  }

  saving.value = true
  try {
    const endpoint = endpointByMode[form.value.mode]
    await api.post(endpoint, buildPayload())
    router.push({ name: 'transactions' })
  } catch (e) {
    const errs = e.response?.data?.errors
    error.value =
      (errs && Object.values(errs)[0]?.[0]) ||
      e.response?.data?.message ||
      'Error al registrar la transacción.'
  } finally {
    saving.value = false
  }
}

watch(() => form.value.mode, async (newMode) => {
  error.value = ''
  form.value.destination_employee_id = ''

  if (newMode === 'ingreso' && !ingresoItems.value.length) {
    addIngresoItem()
  }
  if (newMode !== 'ingreso') {
    if (newMode === 'ajuste') {
      const inactive = selectedAssets.value.filter((p) => !isProductActive(p))
      if (inactive.length) {
        selectedAssets.value = selectedAssets.value.filter(isProductActive)
        error.value = 'Se retiraron de la selección los bienes inactivos.'
      }
    } else if (newMode === 'encargo') {
      const invalid = selectedAssets.value.filter(
        (p) => !isProductActive(p) || hasActiveCustodian(p)
      )
      if (invalid.length) {
        selectedAssets.value = selectedAssets.value.filter(
          (p) => isProductActive(p) && !hasActiveCustodian(p)
        )
        error.value = 'Se retiraron de la selección los bienes inactivos o que ya tienen custodio activo.'
      }
    } else if (newMode === 'descargo') {
      const invalid = selectedAssets.value.filter(
        (p) => !isProductActive(p) || !hasDescargableCustodian(p)
      )
      if (invalid.length) {
        selectedAssets.value = selectedAssets.value.filter(
          (p) => isProductActive(p) && hasDescargableCustodian(p)
        )
        error.value = 'Se retiraron de la selección los bienes inactivos o sin custodio activo.'
      }
      if (hasMixedDescargoCustodians.value) {
        selectedAssets.value = []
        error.value = 'Se limpió la selección porque los bienes en Descargo tenían custodios distintos.'
      }
    } else if (newMode === 'cambio_custodio') {
      const withoutCustodian = selectedAssets.value.filter((p) => !getCustodianId(p))
      if (withoutCustodian.length) {
        selectedAssets.value = selectedAssets.value.filter((p) => Boolean(getCustodianId(p)))
      }
      if (hasMixedCambioCustodians.value) {
        selectedAssets.value = []
        error.value = 'Se limpió la selección porque los bienes tenían custodios distintos.'
      }
    }
    await searchProducts()
    syncOriginFromSelection()
  }
})

onMounted(async () => {
  await loadCatalogs()

  const queryMode = String(route.query.mode || '')
  if (endpointByMode[queryMode]) {
    form.value.mode = queryMode
  }

  if (form.value.mode === 'ingreso') {
    if (!ingresoItems.value.length) addIngresoItem()
  } else {
    await searchProducts()
    if (route.query.product_id) {
      const found = assetResults.value.find((p) => String(p.id) === String(route.query.product_id))
      if (found) {
        if (form.value.mode === 'ajuste' && !isProductActive(found)) {
          error.value = 'El bien seleccionado está inactivo y no puede ajustarse.'
        } else if (form.value.mode === 'encargo' && (!isProductActive(found) || hasActiveCustodian(found))) {
          error.value = 'El bien seleccionado está inactivo o ya tiene custodio activo; no puede encargarse directamente.'
        } else if (form.value.mode === 'descargo' && (!isProductActive(found) || !hasDescargableCustodian(found))) {
          error.value = 'El bien seleccionado está inactivo o no tiene custodio activo para descargar.'
        } else if (form.value.mode === 'cambio_custodio' && !getCustodianId(found)) {
          error.value = 'El bien seleccionado no tiene custodio actual para cambio de custodio.'
        } else {
          selectedAssets.value = [found]
          syncOriginFromSelection()
        }
      }
    }
  }
})
</script>

<template>
  <div class="space-y-4">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 class="text-lg font-bold text-slate-900">Nueva Transacción</h1>
        <p class="text-xs text-slate-500">Formulario dedicado para registro de movimientos y selección de bienes</p>
      </div>
      <router-link
        :to="{ name: 'transactions' }"
        class="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
      >
        ← Volver al historial
      </router-link>
    </div>

    <div class="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
      <button
        v-for="tab in modeTabs"
        :key="tab.key"
        type="button"
        @click="form.mode = tab.key"
        class="px-3 py-1.5 rounded-lg text-xs font-semibold transition"
        :class="form.mode === tab.key ? 'bg-indigo-600 text-white' : 'bg-white text-slate-600 border border-slate-200'"
      >
        {{ tab.label }}
      </button>
    </div>

    <div v-if="catalogWarning" class="p-3 rounded-lg bg-amber-50 text-amber-800 text-xs">{{ catalogWarning }}</div>
    <div v-if="originCustodianConflict" class="p-3 rounded-lg bg-amber-50 text-amber-900 text-xs">
      Los bienes seleccionados tienen custodios anteriores distintos; se tomó el primero como referencia.
    </div>
    <div v-if="error" class="p-3 rounded-lg bg-red-50 text-red-700 text-xs">{{ error }}</div>

    <form @submit.prevent="submit" class="bg-white rounded-xl border border-slate-200 p-6 space-y-5 text-xs">
      <!-- Cabecera general -->
      <div class="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div>
          <label class="block font-semibold mb-1">Fecha de transacción</label>
          <input v-model="form.transaction_date" type="date" required class="w-full rounded border border-slate-300 px-3 py-2" />
        </div>
        <div class="md:col-span-2">
          <label class="block font-semibold mb-1">Motivo (reason)</label>
          <input v-model="form.reason" required placeholder="Ej. Ingreso por acta / Cambio de custodio" class="w-full rounded border border-slate-300 px-3 py-2" />
        </div>
      </div>

      <!-- Regla visual de Ingreso -->
      <div v-if="isIngreso" class="rounded-lg border border-sky-200 bg-sky-50 px-4 py-3 text-sky-900">
        <span class="font-semibold">Regla de Ingreso:</span> al guardar, el bien quedará
        <span class="font-semibold">sin custodio asignado</span> y
        <span class="font-semibold">disponible</span> para su posterior encargo.
      </div>

      <!-- Regla visual de Cambio de custodio -->
      <div v-if="isCambioCustodio" class="rounded-lg border border-indigo-200 bg-indigo-50 px-4 py-3 text-indigo-900">
        <span class="font-semibold">Cambio de custodio:</span> todos los bienes deben pertenecer al
        <span class="font-semibold">mismo custodio actual</span>. Se aplican sin alterar características como un
        <span class="font-semibold">descargo implícito del custodio anterior</span> y
        <span class="font-semibold">encargo al nuevo custodio</span>.
      </div>

      <!-- Custodios según modo -->
      <div v-if="isCambioCustodio" class="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div>
          <label class="block font-semibold mb-1">Custodio anterior (descargo implícito)</label>
          <select v-model="form.previous_employee_id" required class="w-full rounded border border-slate-300 px-3 py-2 bg-slate-50">
            <option value="">-- Seleccionar --</option>
            <option v-for="e in employees" :key="e.id" :value="e.id">{{ formatEmployee(e) }}</option>
          </select>
        </div>
        <div>
          <label class="block font-semibold mb-1">Nuevo custodio (encargo implícito)</label>
          <select v-model="form.new_employee_id" required class="w-full rounded border border-slate-300 px-3 py-2">
            <option value="">-- Seleccionar --</option>
            <option v-for="e in employees" :key="e.id" :value="e.id">{{ formatEmployee(e) }}</option>
          </select>
        </div>
      </div>

      <div v-else-if="isEncargo" class="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div class="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
          <div class="text-[10px] font-bold uppercase text-slate-500">
            Custodio anterior (automático)
          </div>
          <div class="font-medium text-slate-800 mt-0.5">
            {{ originEmployee ? formatEmployee(originEmployee) : 'Responsable de Activos Fijos (por defecto)' }}
          </div>
          <div class="text-[11px] text-slate-500 mt-0.5">
            {{ formatDepartmentLocation(originDepartment) }}
          </div>
        </div>

        <div>
          <label class="block font-semibold mb-1">Funcionario a encargar (destino)</label>
          <select v-model="form.destination_employee_id" required class="w-full rounded border border-slate-300 px-3 py-2">
            <option value="">-- Seleccionar funcionario --</option>
            <option v-for="e in employees" :key="e.id" :value="e.id">{{ formatEmployee(e) }}</option>
          </select>
        </div>
      </div>

      <div v-else-if="isDescargo" class="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div class="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
          <div class="text-[10px] font-bold uppercase text-slate-500">
            Custodio actual a descargar (automático)
          </div>
          <div class="font-medium text-slate-800 mt-0.5">
            {{ originEmployee ? formatEmployee(originEmployee) : 'Selecciona un bien con custodio activo' }}
          </div>
          <div class="text-[11px] text-slate-500 mt-0.5">
            {{ formatDepartmentLocation(originDepartment) }}
          </div>
        </div>

        <div class="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2">
          <div class="text-[10px] font-bold uppercase text-emerald-700">
            Estado resultante del bien
          </div>
          <div class="font-medium text-emerald-900 mt-0.5">
            Sin custodio activo · Habilitado para nuevo encargo
          </div>
          <div class="text-[11px] text-emerald-700 mt-0.5">
            Solo se permiten bienes pertenecientes al mismo custodio actual.
          </div>
        </div>
      </div>

      <div v-else class="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div>
          <label class="block font-semibold mb-1">
            {{ isIngreso ? 'Funcionario que entrega (EOD origen)' : 'Custodio origen / entrega' }}
          </label>
          <select v-model="form.origin_employee_id" class="w-full rounded border border-slate-300 px-3 py-2">
            <option value="">-- Seleccionar funcionario --</option>
            <option v-for="e in employees" :key="e.id" :value="e.id">{{ formatEmployee(e) }}</option>
          </select>
        </div>
        <div>
          <label class="block font-semibold mb-1">
            {{ isIngreso ? 'Funcionario que recibe (EOD destino)' : 'Custodio destino / recibe' }}
          </label>
          <select v-model="form.destination_employee_id" class="w-full rounded border border-slate-300 px-3 py-2">
            <option value="">-- Seleccionar funcionario --</option>
            <option v-for="e in employees" :key="e.id" :value="e.id">{{ formatEmployee(e) }}</option>
          </select>
        </div>
      </div>

      <!-- Departamentos y ubicaciones derivados automáticamente del funcionario -->
      <div class="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div class="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
          <div class="text-[10px] font-bold uppercase text-slate-500">
            {{ isIngreso ? 'Departamento origen (automático)' : 'Departamento origen (custodio anterior)' }}
          </div>
          <div class="font-medium text-slate-800 mt-0.5">
            {{ formatDepartmentLocation(originDepartment) }}
          </div>
        </div>

        <div class="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
          <div class="text-[10px] font-bold uppercase text-slate-500">
            {{ isAjuste ? 'Departamento destino (EOD externa)' : 'Ubicación / Departamento destino' }}
          </div>
          <div class="font-medium text-slate-800 mt-0.5">
            {{ isDescargo ? 'Habilitado / Disponible (sin custodio)' : formatDepartmentLocation(destinationDepartment) }}
          </div>
        </div>

        <div>
          <label class="block font-semibold mb-1">Notas (notes)</label>
          <input v-model="form.notes" placeholder="Observaciones adicionales" class="w-full rounded border border-slate-300 px-3 py-2" />
        </div>
      </div>

      <!-- INGRESO: creación de bienes nuevos con etiquetas explícitas -->
      <div v-if="isIngreso" class="border-t pt-4 space-y-3">
        <div class="flex items-center justify-between">
          <h2 class="font-bold text-slate-900">Bienes a crear ({{ ingresoItems.length }})</h2>
          <button type="button" @click="addIngresoItem" class="rounded bg-slate-800 text-white px-3 py-1.5 text-[11px] font-semibold">
            + Agregar bien
          </button>
        </div>

        <div
          v-for="(row, idx) in ingresoItems"
          :key="idx"
          class="space-y-3 p-4 rounded-lg bg-slate-50 border border-slate-200"
        >
          <div class="flex items-center justify-between">
            <span class="text-[11px] font-bold uppercase text-slate-600">Ítem #{{ idx + 1 }}</span>
            <button
              v-if="ingresoItems.length > 1"
              type="button"
              @click="removeIngresoItem(idx)"
              class="rounded border border-red-200 bg-white text-red-600 px-2.5 py-1 text-[11px] hover:bg-red-50"
            >
              Quitar ítem
            </button>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label class="block text-[11px] font-semibold text-slate-600 mb-1">Categoría</label>
              <select v-model="row.category_id" required class="w-full rounded border border-slate-300 px-2.5 py-1.5 bg-white">
                <option value="" disabled>-- Seleccionar categoría --</option>
                <option v-for="c in categories" :key="c.id" :value="c.id">{{ categoryLabel(c) }}</option>
              </select>
            </div>
            <div>
              <label class="block text-[11px] font-semibold text-slate-600 mb-1">Código ESBYE</label>
              <input v-model="row.esbye_code" required placeholder="Ej. ESBYE-2026-0010" class="w-full rounded border border-slate-300 px-2.5 py-1.5 bg-white" />
            </div>
            <div class="sm:col-span-2">
              <label class="block text-[11px] font-semibold text-slate-600 mb-1">Descripción del bien</label>
              <input v-model="row.description" required placeholder="Ej. Computador portátil HP" class="w-full rounded border border-slate-300 px-2.5 py-1.5 bg-white" />
            </div>
            <div>
              <label class="block text-[11px] font-semibold text-slate-600 mb-1">Serie (serial_number)</label>
              <input v-model="row.serial_number" placeholder="N° de serie" class="w-full rounded border border-slate-300 px-2.5 py-1.5 bg-white" />
            </div>
            <div>
              <label class="block text-[11px] font-semibold text-slate-600 mb-1">Marca (brand)</label>
              <input v-model="row.brand" placeholder="Marca" class="w-full rounded border border-slate-300 px-2.5 py-1.5 bg-white" />
            </div>
            <div>
              <label class="block text-[11px] font-semibold text-slate-600 mb-1">Modelo (model)</label>
              <input v-model="row.model" placeholder="Modelo" class="w-full rounded border border-slate-300 px-2.5 py-1.5 bg-white" />
            </div>
            <div>
              <label class="block text-[11px] font-semibold text-slate-600 mb-1">Color</label>
              <input v-model="row.color" placeholder="Color" class="w-full rounded border border-slate-300 px-2.5 py-1.5 bg-white" />
            </div>
            <div>
              <label class="block text-[11px] font-semibold text-slate-600 mb-1">Condición</label>
              <select v-model="row.condition" class="w-full rounded border border-slate-300 px-2.5 py-1.5 bg-white">
                <option value="BUENO">BUENO</option>
                <option value="REGULAR">REGULAR</option>
                <option value="MALO">MALO</option>
              </select>
            </div>
            <div>
              <label class="block text-[11px] font-semibold text-slate-600 mb-1">Precio ingreso</label>
              <input v-model.number="row.price_in" type="number" step="0.01" min="0" class="w-full rounded border border-slate-300 px-2.5 py-1.5 bg-white" />
            </div>
            <div class="sm:col-span-2">
              <label class="block text-[11px] font-semibold text-slate-600 mb-1">Observaciones del bien</label>
              <input v-model="row.notes" placeholder="Opcional" class="w-full rounded border border-slate-300 px-2.5 py-1.5 bg-white" />
            </div>
          </div>
        </div>
      </div>

      <!-- FLUJOS SOBRE BIENES EXISTENTES -->
      <div v-else class="border-t pt-4 space-y-3">
        <div class="text-[11px] text-slate-600">
          <template v-if="isDescargo">
            Mostrando solo bienes activos; todos los bienes seleccionados en un Descargo deben pertenecer al mismo custodio actual.
          </template>
          <template v-else-if="isCambioCustodio">
            Selecciona bienes que pertenezcan todos al mismo custodio actual.
          </template>
          <template v-else-if="isEncargo">
            Mostrando solo bienes activos; selecciona bienes sin custodio activo para encargar.
          </template>
          <template v-else>
            Busca y selecciona los bienes para este movimiento.
          </template>
        </div>

        <div class="flex gap-2">
          <input
            v-model="assetSearch"
            @keyup.enter.prevent="searchProducts"
            placeholder="Buscar por código ESBYE, serie, marca o modelo..."
            class="flex-1 rounded border border-slate-300 px-3 py-2"
          />
          <button
            type="button"
            @click="searchProducts"
            :disabled="searchingAssets"
            class="rounded bg-slate-900 px-4 py-2 text-white font-semibold disabled:opacity-50"
          >
            {{ searchingAssets ? 'Buscando...' : 'Buscar' }}
          </button>
        </div>

        <div class="border border-slate-200 rounded-lg divide-y max-h-72 overflow-y-auto">
          <div v-if="!visibleAssetResults.length" class="p-4 text-center text-slate-400">
            No hay bienes para mostrar con este filtro.
          </div>
          <label
            v-for="p in visibleAssetResults"
            :key="p.id"
            class="flex items-center justify-between gap-3 px-3 py-2.5 transition"
            :class="[
              isSelected(p.id) ? 'bg-indigo-50/70' : 'hover:bg-slate-50',
              isAssetDisabled(p) && !isSelected(p.id) ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer',
            ]"
          >
            <div class="flex items-center gap-2.5 min-w-0">
              <input
                type="checkbox"
                :checked="isSelected(p.id)"
                :disabled="isAssetDisabled(p) && !isSelected(p.id)"
                @change="toggleAsset(p)"
              />
              <span class="font-mono font-semibold text-slate-800 whitespace-nowrap">
                {{ p.esbye_code || p.code || `#${p.id}` }}
              </span>
              <span class="truncate text-slate-700">{{ p.description || p.name || '-' }}</span>
              <span
                v-if="hasActiveCustodian(p)"
                class="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[10px] font-semibold whitespace-nowrap"
              >
                Custodio: {{ formatEmployee(extractCurrentCustodian(p)) }}
              </span>
              <span
                v-else
                class="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-semibold whitespace-nowrap"
              >
                Sin custodio activo
              </span>
            </div>
            <div class="text-[11px] text-slate-400 whitespace-nowrap">
              {{ [p.serial_number, p.brand, p.model].filter(Boolean).join(' - ') || '-' }}
            </div>
          </label>
        </div>

        <!-- Chips de bienes seleccionados -->
        <div v-if="selectedAssets.length" class="flex flex-wrap gap-2 pt-1">
          <button
            v-for="p in selectedAssets"
            :key="p.id"
            type="button"
            @click="toggleAsset(p)"
            class="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 border border-indigo-200 px-3 py-1 text-[11px] text-indigo-800 hover:bg-indigo-100"
          >
            <span>{{ p.esbye_code || p.code || p.id }} · {{ p.description || p.name || '' }}</span>
            <span class="font-bold">×</span>
          </button>
        </div>

        <!-- Campos adicionales para Cambio de características -->
        <div v-if="isCambioCaracteristicas" class="border-t pt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <div>
            <label class="block text-[11px] font-semibold text-slate-600 mb-1">Nueva marca</label>
            <input v-model="form.characteristics.brand" class="w-full rounded border border-slate-300 px-2.5 py-1.5" />
          </div>
          <div>
            <label class="block text-[11px] font-semibold text-slate-600 mb-1">Nuevo modelo</label>
            <input v-model="form.characteristics.model" class="w-full rounded border border-slate-300 px-2.5 py-1.5" />
          </div>
          <div>
            <label class="block text-[11px] font-semibold text-slate-600 mb-1">Nueva serie</label>
            <input v-model="form.characteristics.serial_number" class="w-full rounded border border-slate-300 px-2.5 py-1.5" />
          </div>
          <div>
            <label class="block text-[11px] font-semibold text-slate-600 mb-1">Nuevo color</label>
            <input v-model="form.characteristics.color" class="w-full rounded border border-slate-300 px-2.5 py-1.5" />
          </div>
          <div>
            <label class="block text-[11px] font-semibold text-slate-600 mb-1">Nueva condición</label>
            <select v-model="form.characteristics.condition" class="w-full rounded border border-slate-300 px-2.5 py-1.5 bg-white">
              <option value="BUENO">BUENO</option>
              <option value="REGULAR">REGULAR</option>
              <option value="MALO">MALO</option>
            </select>
          </div>
          <div>
            <label class="block text-[11px] font-semibold text-slate-600 mb-1">Notas de cambio</label>
            <input v-model="form.characteristics.notes" class="w-full rounded border border-slate-300 px-2.5 py-1.5" />
          </div>
        </div>
      </div>

      <!-- Botones finales -->
      <div class="flex justify-end gap-2 border-t pt-4">
        <router-link
          :to="{ name: 'transactions' }"
          class="rounded-lg border border-slate-300 px-4 py-2 font-semibold text-slate-700 hover:bg-slate-50"
        >
          Cancelar
        </router-link>
        <button
          type="submit"
          :disabled="saving"
          class="rounded-lg bg-indigo-600 px-5 py-2 font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
        >
          {{ saving ? 'Registrando...' : 'Registrar Transacción' }}
        </button>
      </div>
    </form>
  </div>
</template>