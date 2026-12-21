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
const categories = ref([])
const loadingCategories = ref(false)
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
})

// Borrador de ítem (1 a 1) para modo `ingreso` + lista de ítems a ingresar
const createEmptyIngresoItem = () => ({
  category_id: '',
  esbye_code: '',
  description: '',
  price_in: '',
  brand: '',
  model: '',
  serial_number: '',
  color: '',
  condition: 'BUENO',
})

const draftItem = ref(createEmptyIngresoItem())
const ingresoItems = ref([])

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

const showOriginField = computed(() =>
  ['ingreso', 'ajuste', 'cambio_custodio'].includes(mode.value)
)

const showDestinationField = computed(() =>
  ['ingreso', 'ajuste', 'encargo', 'cambio_custodio'].includes(mode.value)
)

const showCustodianFields = computed(
  () => showOriginField.value || showDestinationField.value
)

const showEntregaRecibeSummary = computed(() =>
  ['ingreso', 'ajuste'].includes(mode.value)
)

const selectedAssets = computed(() =>
  selectedProductIds.value
    .map((id) => selectedProductsMap.value[id] || products.value.find((p) => p.id === id))
    .filter(Boolean)
)

const primaryAsset = computed(() => selectedAssets.value[0] || null)

const getAssetCustodian = (asset) =>
  asset?.current_employee || asset?.employee || asset?.custodian || null

const getAssetCustodianId = (asset) => {
  const emp = getAssetCustodian(asset)
  if (emp?.id) return String(emp.id)
  if (asset?.current_employee_id) return String(asset.current_employee_id)
  if (asset?.employee_id) return String(asset.employee_id)
  return ''
}

const isAssetAssigned = (asset) => Boolean(getAssetCustodianId(asset))

const lockedCustodianId = computed(() => {
  if (!['descargo', 'cambio_custodio'].includes(mode.value)) return ''
  for (const asset of selectedAssets.value) {
    const custId = getAssetCustodianId(asset)
    if (custId) return custId
  }
  return ''
})

const lockedCustodianLabel = computed(() => {
  if (!lockedCustodianId.value) return ''
  const found = selectedAssets.value.find(
    (a) => getAssetCustodianId(a) === lockedCustodianId.value
  )
  const emp = found ? getAssetCustodian(found) : null
  if (emp) return formatEmployee(emp)
  const fromCatalog = employees.value.find(
    (e) => String(e.id) === lockedCustodianId.value
  )
  return fromCatalog ? formatEmployee(fromCatalog) : `ID #${lockedCustodianId.value}`
})

const isAssetDisabled = (asset) => {
  if (mode.value === 'encargo') {
    return isAssetAssigned(asset)
  }
  if (['descargo', 'cambio_custodio'].includes(mode.value)) {
    if (!isAssetAssigned(asset)) return true
    if (!lockedCustodianId.value) return false
    return getAssetCustodianId(asset) !== lockedCustodianId.value
  }
  return false
}

const getAssetDisabledReason = (asset) => {
  if (mode.value === 'encargo' && isAssetAssigned(asset)) {
    return 'Ya tiene custodio asignado'
  }
  if (['descargo', 'cambio_custodio'].includes(mode.value) && !isAssetAssigned(asset)) {
    return 'Sin custodio asignado'
  }
  if (
    ['descargo', 'cambio_custodio'].includes(mode.value) &&
    lockedCustodianId.value &&
    getAssetCustodianId(asset) !== lockedCustodianId.value
  ) {
    return 'Pertenece a otro custodio'
  }
  return ''
}

const formatEmployee = (emp) => {
  if (!emp) return 'Sin asignar'
  const fullName =
    [emp.name, emp.lastname].filter(Boolean).join(' ').trim() ||
    emp.full_name ||
    'Funcionario'
  return emp.ci ? `${fullName} (${emp.ci})` : fullName
}

const formatCategory = (cat) => {
  if (!cat) return '—'
  return cat.name || cat.description || `Categoría #${cat.id}`
}

const getCategoryNameById = (categoryId) => {
  const found = categories.value.find((c) => String(c.id) === String(categoryId))
  return found ? formatCategory(found) : '—'
}

const originEmployee = computed(
  () =>
    employees.value.find(
      (e) => String(e.id) === String(form.value.origin_employee_id)
    ) || null
)

const destinationEmployee = computed(
  () =>
    employees.value.find(
      (e) => String(e.id) === String(form.value.destination_employee_id)
    ) || null
)

const sameOriginAndDestination = computed(
  () =>
    Boolean(form.value.origin_employee_id) &&
    String(form.value.origin_employee_id) ===
      String(form.value.destination_employee_id)
)

const formatEmployeeOrg = (emp) => {
  if (!emp) return 'Sin asignar'
  const dept = emp.department
  const area = dept?.area
  const eod = area?.eod
  const parts = [
    eod?.code ? `${eod.code} - ${eod.name || ''}`.trim() : eod?.name,
    area?.name,
    dept?.name,
  ].filter(Boolean)
  return parts.length ? parts.join(' / ') : 'Sin unidad asignada'
}

const formatEmployeeLocation = (emp) =>
  emp?.department?.location || emp?.location || 'Sin ubicación registrada'

const formatCustodian = (item) => {
  const emp = getAssetCustodian(item)
  return emp ? formatEmployee(emp) : 'Sin asignar'
}

const formatDepartment = (item) => {
  const dept =
    item?.current_department ||
    item?.department ||
    item?.current_employee?.department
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

watch(lockedCustodianId, (newCustId) => {
  if (mode.value === 'cambio_custodio' && newCustId) {
    form.value.origin_employee_id = Number(newCustId)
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
  } else if (newMode === 'encargo') {
    selectedProductIds.value = selectedProductIds.value.filter((id) => {
      const asset =
        selectedProductsMap.value[id] || products.value.find((p) => p.id === id)
      return asset ? !isAssetAssigned(asset) : false
    })
  } else if (['descargo', 'cambio_custodio'].includes(newMode)) {
    const validIds = selectedProductIds.value.filter((id) => {
      const asset =
        selectedProductsMap.value[id] || products.value.find((p) => p.id === id)
      return asset ? isAssetAssigned(asset) : false
    })
    const firstCust = validIds
      .map((id) => {
        const asset =
          selectedProductsMap.value[id] || products.value.find((p) => p.id === id)
        return asset ? getAssetCustodianId(asset) : ''
      })
      .find(Boolean)

    selectedProductIds.value = firstCust
      ? validIds.filter((id) => {
          const asset =
            selectedProductsMap.value[id] || products.value.find((p) => p.id === id)
          return asset ? getAssetCustodianId(asset) === firstCust : false
        })
      : []

    if (newMode === 'cambio_custodio') {
      form.value.origin_employee_id = firstCust ? Number(firstCust) : ''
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
    .filter(
      ([key]) =>
        String(charForm.value[key] ?? '').trim() !==
        String(asset[key] ?? '').trim()
    )
    .map(([key, label]) => ({
      key,
      label,
      from: asset[key] || '-',
      to: String(charForm.value[key] ?? '').trim() || '-',
    }))
})

const ingresoTotalValue = computed(() =>
  ingresoItems.value.reduce((sum, it) => sum + Number(it.price_in || 0), 0)
)

const addIngresoItem = () => {
  error.value = ''
  const categoryId = draftItem.value.category_id
  const desc = draftItem.value.description.trim()
  const code = draftItem.value.esbye_code.trim()

  if (!categoryId) {
    error.value = 'Selecciona la categoría del bien antes de agregarlo.'
    return
  }
  if (!desc && !code) {
    error.value = 'Ingresa al menos el código ESBYE o la descripción del bien para agregarlo.'
    return
  }

  ingresoItems.value.push({
    category_id: Number(categoryId),
    esbye_code: code || null,
    description: desc || null,
    price_in: Number(draftItem.value.price_in || 0),
    brand: draftItem.value.brand.trim() || null,
    model: draftItem.value.model.trim() || null,
    serial_number: draftItem.value.serial_number.trim() || null,
    color: draftItem.value.color.trim() || null,
    condition: draftItem.value.condition || 'BUENO',
  })

  draftItem.value = createEmptyIngresoItem()
}

const removeIngresoItem = (index) => {
  ingresoItems.value.splice(index, 1)
}

const fetchEmployees = async () => {
  try {
    const { data } = await api.get('/catalogs/employees', {
      params: { per_page: 200 },
    })
    employees.value = Array.isArray(data?.data)
      ? data.data
      : Array.isArray(data)
        ? data
        : []
  } catch {
    employees.value = []
  }
}

const fetchCategories = async () => {
  loadingCategories.value = true
  try {
    let data
    try {
      const res = await api.get('/catalogs/categories', { params: { per_page: 200 } })
      data = res.data
    } catch {
      const res = await api.get('/categories', { params: { per_page: 200 } })
      data = res.data
    }
    categories.value = Array.isArray(data?.data)
      ? data.data
      : Array.isArray(data)
        ? data
        : []
  } catch {
    categories.value = []
  } finally {
    loadingCategories.value = false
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
      selectedProductsMap.value[item.id] = {
        ...selectedProductsMap.value[item.id],
        ...item,
      }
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
      if (mode.value === 'encargo' && isAssetAssigned(asset)) {
        error.value =
          'El bien consultado ya tiene un custodio asignado y no puede encargarse.'
        return
      }
      if (['descargo', 'cambio_custodio'].includes(mode.value) && !isAssetAssigned(asset)) {
        error.value =
          'El bien consultado no tiene custodio asignado.'
        return
      }
      selectedProductIds.value = [asset.id]
      hydrateCharFormFromAsset(asset)
      if (mode.value === 'cambio_custodio') {
        const custId = getAssetCustodianId(asset)
        if (custId) form.value.origin_employee_id = Number(custId)
      }
    }
  } catch {
    // Si no existe, se ignora y el usuario puede buscarlo
  }
}

const toggleProductSelection = (asset) => {
  error.value = ''
  selectedProductsMap.value[asset.id] = {
    ...selectedProductsMap.value[asset.id],
    ...asset,
  }

  if (isCharacteristics.value) {
    selectedProductIds.value =
      selectedProductIds.value[0] === asset.id ? [] : [asset.id]
    if (selectedProductIds.value.length === 1) {
      hydrateCharFormFromAsset(asset)
    }
    return
  }

  if (mode.value === 'encargo' && isAssetAssigned(asset)) {
    error.value =
      'Solo se pueden asignar bienes que no tengan ningún funcionario asignado.'
    return
  }

  if (['descargo', 'cambio_custodio'].includes(mode.value) && !isAssetAssigned(asset)) {
    error.value =
      'No se pueden seleccionar bienes que no tengan un custodio asignado.'
    return
  }

  const idx = selectedProductIds.value.indexOf(asset.id)
  if (idx >= 0) {
    selectedProductIds.value.splice(idx, 1)
    if (
      mode.value === 'cambio_custodio' &&
      !selectedProductIds.value.length
    ) {
      form.value.origin_employee_id = ''
    }
    return
  }

  if (['descargo', 'cambio_custodio'].includes(mode.value)) {
    const custId = getAssetCustodianId(asset)
    if (lockedCustodianId.value && custId !== lockedCustodianId.value) {
      error.value =
        'Solo puedes seleccionar bienes que pertenezcan al mismo custodio actual.'
      return
    }
    selectedProductIds.value.push(asset.id)
    if (mode.value === 'cambio_custodio' && custId) {
      form.value.origin_employee_id = Number(custId)
    }
    return
  }

  selectedProductIds.value.push(asset.id)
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

const resolveIngresoItemsForSubmit = () => {
  if (ingresoItems.value.length) {
    return ingresoItems.value.map((it) => ({
      category_id: Number(it.category_id),
      esbye_code: it.esbye_code,
      description: it.description,
      price_in: Number(it.price_in || 0),
      unit_price: Number(it.price_in || 0),
      brand: it.brand,
      model: it.model,
      serial_number: it.serial_number,
      color: it.color,
      condition: it.condition || 'BUENO',
    }))
  }

  const categoryId = draftItem.value.category_id
  const desc = draftItem.value.description.trim()
  const code = draftItem.value.esbye_code.trim()
  if (!categoryId || (!desc && !code)) return []

  const price = Number(draftItem.value.price_in || 0)
  return [
    {
      category_id: Number(categoryId),
      esbye_code: code || null,
      description: desc || null,
      price_in: price,
      unit_price: price,
      brand: draftItem.value.brand.trim() || null,
      model: draftItem.value.model.trim() || null,
      serial_number: draftItem.value.serial_number.trim() || null,
      color: draftItem.value.color.trim() || null,
      condition: draftItem.value.condition || 'BUENO',
    },
  ]
}

const submitTransaction = async () => {
  error.value = ''
  success.value = ''

  if (!form.value.reason.trim()) {
    error.value = 'El motivo (reason) es obligatorio.'
    return
  }

  if (mode.value === 'characteristics') {
    if (selectedProductIds.value.length !== 1 || !primaryAsset.value) {
      error.value =
        'El cambio de características solo se puede realizar a 1 solo bien.'
      return
    }

    const characteristics = buildCharacteristicsPayload()
    if (!Object.keys(characteristics).length) {
      error.value =
        'Modifica al menos una característica o agrega observaciones antes de registrar.'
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

      const { data } = await api.post(
        '/transactions/cambio-caracteristicas',
        payload
      )
      success.value =
        data?.message || 'Cambio de características registrado correctamente.'
      setTimeout(() => router.push('/transactions'), 700)
    } catch (e) {
      error.value =
        e.response?.data?.message || 'No se pudo registrar la transacción.'
    } finally {
      submitting.value = false
    }
    return
  }

  if (mode.value === 'encargo' && !form.value.destination_employee_id) {
    error.value = 'Debes seleccionar un custodio de destino para el encargo.'
    return
  }

  if (mode.value === 'encargo' && selectedAssets.value.some(isAssetAssigned)) {
    error.value =
      'Solo se pueden encargar bienes que no tengan funcionario asignado.'
    return
  }

  if (mode.value === 'descargo' && selectedAssets.value.some((a) => !isAssetAssigned(a))) {
    error.value =
      'No se puede descargar un bien que no tiene custodio asignado.'
    return
  }

  if (
    ['descargo', 'cambio_custodio'].includes(mode.value) &&
    selectedAssets.value.length
  ) {
    if (mode.value === 'cambio_custodio' && selectedAssets.value.some((a) => !isAssetAssigned(a))) {
      error.value =
        'En cambio de custodio solo se pueden escoger bienes que tengan un custodio actual.'
      return
    }
    const custodians = new Set(
      selectedAssets.value.map((a) => getAssetCustodianId(a)).filter(Boolean)
    )
    if (custodians.size > 1) {
      error.value =
        'Solo se pueden seleccionar bienes correspondientes a un solo custodio actual.'
      return
    }
  }

  if (mode.value === 'cambio_custodio' && !form.value.destination_employee_id) {
    error.value =
      'Debes seleccionar el nuevo custodio de destino para el cambio de custodio.'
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
        destination_employee_id: Number(form.value.destination_employee_id),
        product_ids: selectedProductIds.value,
      })
      success.value = data?.message || 'Encargo registrado correctamente.'
    } else if (mode.value === 'descargo') {
      const { data } = await api.post('/transactions/descargos', {
        transaction_date: form.value.transaction_date,
        reason: form.value.reason.trim(),
        notes: form.value.notes.trim() || null,
        origin_employee_id: lockedCustodianId.value
          ? Number(lockedCustodianId.value)
          : form.value.origin_employee_id || null,
        product_ids: selectedProductIds.value,
      })
      success.value = data?.message || 'Descargo registrado correctamente.'
    } else if (mode.value === 'cambio_custodio') {
      const previousEmployeeId = lockedCustodianId.value
        ? Number(lockedCustodianId.value)
        : form.value.origin_employee_id
          ? Number(form.value.origin_employee_id)
          : null
      const newEmployeeId = Number(form.value.destination_employee_id)

      const { data } = await api.post('/transactions/cambios-custodio', {
        transaction_date: form.value.transaction_date,
        reason: form.value.reason.trim(),
        notes: form.value.notes.trim() || null,
        previous_employee_id: previousEmployeeId,
        new_employee_id: newEmployeeId,
        origin_employee_id: previousEmployeeId,
        destination_employee_id: newEmployeeId,
        product_ids: selectedProductIds.value,
        generate_acts: ['descargo', 'encargo'],
      })
      success.value =
        data?.message ||
        'Cambio de custodio registrado correctamente (actas de descargo y encargo).'
    } else if (mode.value === 'ajuste') {
      const { data } = await api.post('/transactions/ajustes', {
        transaction_date: form.value.transaction_date,
        reason: form.value.reason.trim(),
        notes: form.value.notes.trim() || null,
        origin_employee_id: form.value.origin_employee_id || null,
        destination_employee_id: form.value.destination_employee_id || null,
        product_ids: selectedProductIds.value,
      })
      success.value = data?.message || 'Ajuste registrado correctamente.'
    } else {
      const itemsToSubmit = resolveIngresoItemsForSubmit()
      if (!itemsToSubmit.length) {
        error.value =
          'Selecciona la categoría y agrega al menos un bien a la lista de ingreso.'
        submitting.value = false
        return
      }

      const first = itemsToSubmit[0]
      const { data } = await api.post('/transactions/ingresos', {
        transaction_date: form.value.transaction_date,
        reason: form.value.reason.trim(),
        notes: form.value.notes.trim() || null,
        origin_employee_id: form.value.origin_employee_id || null,
        destination_employee_id: form.value.destination_employee_id || null,
        items: itemsToSubmit,
        category_id: first.category_id,
        esbye_code: first.esbye_code,
        description: first.description,
        price_in: first.price_in,
        brand: first.brand,
        model: first.model,
        serial_number: first.serial_number,
        color: first.color,
        condition: first.condition,
      })
      success.value = data?.message || 'Ingreso registrado correctamente.'
    }

    setTimeout(() => router.push('/transactions'), 700)
  } catch (e) {
    error.value =
      e.response?.data?.message || 'No se pudo registrar la transacción.'
  } finally {
    submitting.value = false
  }
}

onMounted(async () => {
  const queryType = String(
    route.query.type || route.query.mode || ''
  ).toLowerCase()
  if (MODES.some((m) => m.key === queryType)) {
    mode.value = queryType
  }

  await Promise.all([fetchEmployees(), fetchCategories(), fetchProducts()])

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

    <div
      v-if="error"
      class="rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-xs text-red-700"
    >
      {{ error }}
    </div>
    <div
      v-if="success"
      class="rounded-lg bg-emerald-50 border border-emerald-200 px-4 py-3 text-xs text-emerald-800"
    >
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

      <!-- Custodios (origen y/o destino según modo) -->
      <div v-if="showCustodianFields" class="space-y-3 text-xs">
        <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div v-if="showOriginField">
            <label class="block font-semibold text-slate-700 mb-1">
              {{ mode === 'cambio_custodio' ? 'Custodio origen (detectado)' : 'Custodio origen / entrega' }}
            </label>
            <select
              v-model="form.origin_employee_id"
              :disabled="mode === 'cambio_custodio' && Boolean(lockedCustodianId)"
              class="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white disabled:bg-slate-100"
            >
              <option value="">— Seleccionar funcionario —</option>
              <option v-for="emp in employees" :key="`orig-${emp.id}`" :value="emp.id">
                {{ formatEmployee(emp) }}
              </option>
            </select>
          </div>

          <div v-if="showDestinationField">
            <label class="block font-semibold text-slate-700 mb-1">
              {{ mode === 'encargo' ? 'Custodio destino (asignación)' : 'Custodio destino / recibe' }}
            </label>
            <select
              v-model="form.destination_employee_id"
              class="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white"
            >
              <option value="">— Seleccionar funcionario —</option>
              <option v-for="emp in employees" :key="`dest-${emp.id}`" :value="emp.id">
                {{ formatEmployee(emp) }}
              </option>
            </select>
          </div>
        </div>

        <!-- Resumen de entrega y recepción en INGRESO y AJUSTE (estilo cuadro de encargo) -->
        <div
          v-if="showEntregaRecibeSummary && (originEmployee || destinationEmployee)"
          class="space-y-2.5"
        >
          <div v-if="sameOriginAndDestination" class="flex justify-end">
            <span class="rounded-md bg-amber-100 px-2.5 py-1 text-[11px] font-medium text-amber-800">
              El funcionario que entrega y recibe es el mismo
            </span>
          </div>

          <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div
              v-if="originEmployee"
              class="rounded-xl border border-indigo-200 bg-indigo-50/50 p-3.5 space-y-1"
            >
              <div class="text-[11px] font-semibold uppercase tracking-wide text-indigo-700">
                Datos del funcionario que entrega (Origen)
              </div>
              <div class="font-semibold text-slate-900">{{ formatEmployee(originEmployee) }}</div>
              <div class="text-slate-600">
                Cargo: {{ originEmployee.job_title || originEmployee.position || 'No especificado' }}
              </div>
              <div class="text-slate-600">Unidad: {{ formatEmployeeOrg(originEmployee) }}</div>
              <div class="text-slate-500">Ubicación: {{ formatEmployeeLocation(originEmployee) }}</div>
            </div>

            <div
              v-if="destinationEmployee"
              class="rounded-xl border border-indigo-200 bg-indigo-50/50 p-3.5 space-y-1"
            >
              <div class="text-[11px] font-semibold uppercase tracking-wide text-indigo-700">
                Datos del funcionario que recibe (Destino)
              </div>
              <div class="font-semibold text-slate-900">{{ formatEmployee(destinationEmployee) }}</div>
              <div class="text-slate-600">
                Cargo: {{ destinationEmployee.job_title || destinationEmployee.position || 'No especificado' }}
              </div>
              <div class="text-slate-600">Unidad: {{ formatEmployeeOrg(destinationEmployee) }}</div>
              <div class="text-slate-500">Ubicación: {{ formatEmployeeLocation(destinationEmployee) }}</div>
            </div>
          </div>
        </div>

        <!-- Info del custodio destino en ENCARGO -->
        <div
          v-if="mode === 'encargo' && destinationEmployee"
          class="rounded-xl border border-indigo-200 bg-indigo-50/50 p-3.5 space-y-1"
        >
          <div class="text-[11px] font-semibold uppercase tracking-wide text-indigo-700">
            Datos del custodio destino (Encargo)
          </div>
          <div class="font-semibold text-slate-900">{{ formatEmployee(destinationEmployee) }}</div>
          <div class="text-slate-600">
            Cargo: {{ destinationEmployee.job_title || destinationEmployee.position || 'No especificado' }}
          </div>
          <div class="text-slate-600">Unidad: {{ formatEmployeeOrg(destinationEmployee) }}</div>
          <div class="text-slate-500">Ubicación: {{ formatEmployeeLocation(destinationEmployee) }}</div>
        </div>

        <!-- Aviso de actas en CAMBIO DE CUSTODIO -->
        <div
          v-if="mode === 'cambio_custodio'"
          class="rounded-xl border border-slate-200 bg-slate-50 p-3 text-[11px] text-slate-600"
        >
          Se generarán las actas de <strong class="text-slate-800">descargo</strong> (custodio actual) y
          <strong class="text-slate-800">encargo</strong> (nuevo custodio) para los bienes seleccionados.
        </div>
      </div>

      <!-- Campos de ingreso (1 a 1) + lista de bienes -->
      <div v-if="mode === 'ingreso'" class="space-y-3 text-xs">
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <select
            v-model="draftItem.category_id"
            :disabled="loadingCategories"
            class="rounded-lg border border-slate-300 px-3 py-2 bg-white disabled:bg-slate-100"
          >
            <option value="">
              {{ loadingCategories ? 'Cargando categorías...' : '— Categoría —' }}
            </option>
            <option v-for="cat in categories" :key="cat.id" :value="cat.id">
              {{ formatCategory(cat) }}
            </option>
          </select>
          <input
            v-model="draftItem.esbye_code"
            placeholder="Código ESBYE"
            class="rounded-lg border border-slate-300 px-3 py-2"
          />
          <input
            v-model="draftItem.description"
            placeholder="Descripción del bien"
            class="rounded-lg border border-slate-300 px-3 py-2"
          />
          <input
            v-model="draftItem.price_in"
            type="number"
            step="0.01"
            placeholder="Valor ingreso ($)"
            class="rounded-lg border border-slate-300 px-3 py-2"
          />
          <input
            v-model="draftItem.brand"
            placeholder="Marca"
            class="rounded-lg border border-slate-300 px-3 py-2"
          />
          <input
            v-model="draftItem.model"
            placeholder="Modelo"
            class="rounded-lg border border-slate-300 px-3 py-2"
          />
          <input
            v-model="draftItem.serial_number"
            placeholder="N° Serie"
            class="rounded-lg border border-slate-300 px-3 py-2"
          />
          <div class="flex gap-2">
            <input
              v-model="draftItem.color"
              placeholder="Color"
              class="w-full rounded-lg border border-slate-300 px-3 py-2"
            />
            <select
              v-model="draftItem.condition"
              class="rounded-lg border border-slate-300 px-2 py-2 bg-white"
            >
              <option value="BUENO">BUENO</option>
              <option value="REGULAR">REGULAR</option>
              <option value="MALO">MALO</option>
            </select>
            <button
              type="button"
              @click="addIngresoItem"
              class="shrink-0 rounded-lg bg-slate-900 text-white px-3 py-2 font-semibold hover:bg-slate-800"
            >
              + Agregar
            </button>
          </div>
        </div>

        <div class="rounded-lg border border-slate-200 overflow-x-auto">
          <table class="w-full text-left border-collapse text-[11px]">
            <thead class="bg-slate-50 text-slate-600 border-b border-slate-200">
              <tr>
                <th class="py-2 px-3">#</th>
                <th class="py-2 px-3">Categoría</th>
                <th class="py-2 px-3">Código</th>
                <th class="py-2 px-3">Descripción</th>
                <th class="py-2 px-3">Marca / Modelo</th>
                <th class="py-2 px-3">Serie / Color</th>
                <th class="py-2 px-3">Condición</th>
                <th class="py-2 px-3 text-right">Valor</th>
                <th class="py-2 px-3 text-right">Acción</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100">
              <tr v-if="!ingresoItems.length">
                <td colspan="9" class="py-3 px-3 text-center text-slate-400">
                  No has agregado bienes a la lista. Selecciona la categoría, ingresa cada bien 1 a 1 y pulsa "+ Agregar" (o llena los campos si es 1 solo bien).
                </td>
              </tr>
              <tr v-for="(it, idx) in ingresoItems" :key="idx">
                <td class="py-2 px-3">{{ idx + 1 }}</td>
                <td class="py-2 px-3 text-slate-700">{{ getCategoryNameById(it.category_id) }}</td>
                <td class="py-2 px-3 font-mono text-indigo-700">{{ it.esbye_code || '—' }}</td>
                <td class="py-2 px-3 font-medium text-slate-900">{{ it.description || '—' }}</td>
                <td class="py-2 px-3 text-slate-600">
                  {{ [it.brand, it.model].filter(Boolean).join(' / ') || '—' }}
                </td>
                <td class="py-2 px-3 text-slate-600">
                  {{ [it.serial_number, it.color].filter(Boolean).join(' · ') || '—' }}
                </td>
                <td class="py-2 px-3 text-slate-600">{{ it.condition }}</td>
                <td class="py-2 px-3 text-right">
                  ${{ Number(it.price_in || 0).toFixed(2) }}
                </td>
                <td class="py-2 px-3 text-right">
                  <button
                    type="button"
                    @click="removeIngresoItem(idx)"
                    class="text-red-600 hover:underline font-semibold"
                  >
                    Quitar
                  </button>
                </td>
              </tr>
            </tbody>
            <tfoot v-if="ingresoItems.length" class="bg-slate-50 font-semibold text-slate-800">
              <tr>
                <td colspan="7" class="py-2 px-3 text-right">Total bienes ({{ ingresoItems.length }}):</td>
                <td class="py-2 px-3 text-right">${{ ingresoTotalValue.toFixed(2) }}</td>
                <td />
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      <!-- Selector de bienes -->
      <div v-if="mode !== 'ingreso'" class="space-y-2.5">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="text-xs font-semibold text-slate-700">
            {{
              isCharacteristics
                ? 'Busca y selecciona 1 bien para actualizar'
                : mode === 'encargo'
                  ? 'Busca y selecciona bienes sin custodio asignado'
                  : ['descargo', 'cambio_custodio'].includes(mode)
                    ? 'Busca y selecciona bienes con custodio actual (de un solo custodio)'
                    : 'Busca y selecciona los bienes'
            }}
            <span class="ml-1 text-indigo-700">
              ({{
                isCharacteristics
                  ? primaryAsset
                    ? '1 seleccionado'
                    : '0 seleccionados'
                  : `${selectedProductIds.length} seleccionados`
              }})
            </span>
            <span
              v-if="['descargo', 'cambio_custodio'].includes(mode) && lockedCustodianId"
              class="ml-2 rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700"
            >
              Custodio: {{ lockedCustodianLabel }}
            </span>
          </div>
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
            class="flex items-center justify-between gap-3 p-3 transition"
            :class="[
              isAssetDisabled(asset)
                ? 'bg-slate-50/80 opacity-55 cursor-not-allowed'
                : 'cursor-pointer hover:bg-slate-50',
              isCharacteristics && primaryAsset?.id === asset.id ? 'bg-indigo-50/70' : '',
            ]"
          >
            <div class="flex items-start gap-2.5">
              <input
                :type="isCharacteristics ? 'radio' : 'checkbox'"
                :name="isCharacteristics ? 'characteristic_asset' : undefined"
                :disabled="isAssetDisabled(asset)"
                :checked="
                  isCharacteristics
                    ? primaryAsset?.id === asset.id
                    : selectedProductIds.includes(asset.id)
                "
                @change="toggleProductSelection(asset)"
                class="mt-0.5 border-slate-300 text-indigo-600 disabled:cursor-not-allowed"
              />
              <div>
                <div class="font-semibold text-slate-900">
                  <span class="font-mono text-indigo-700 mr-1.5">{{ asset.esbye_code || `#${asset.id}` }}</span>
                  {{ asset.description }}
                  <span
                    v-if="getAssetDisabledReason(asset)"
                    class="ml-2 rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-medium text-slate-700"
                  >
                    {{ getAssetDisabledReason(asset) }}
                  </span>
                </div>
                <div class="text-[11px] text-slate-500">
                  {{
                    [asset.serial_number, asset.brand, asset.model, asset.color, asset.condition]
                      .filter(Boolean)
                      .join(' · ') || '-'
                  }}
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

        <div
          v-if="!primaryAsset"
          class="rounded-lg border border-dashed border-indigo-300 bg-white p-4 text-center text-slate-500"
        >
          Selecciona un bien de la lista para cargar sus características actuales.
        </div>

        <template v-else>
          <div class="rounded-lg border border-slate-200 bg-white p-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <span class="font-mono font-bold text-indigo-700">{{ primaryAsset.esbye_code }}</span>
              <span class="ml-2 font-semibold text-slate-900">{{ primaryAsset.description }}</span>
            </div>
            <div class="text-[11px] text-slate-500">
              Custodio actual (sin cambios):
              <strong class="text-slate-700">{{ formatCustodian(primaryAsset) }}</strong>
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
              <input
                v-model="charForm.serial_number"
                class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono"
              />
            </div>
            <div>
              <label class="block font-semibold text-slate-700 mb-1">Color</label>
              <input v-model="charForm.color" class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2" />
            </div>
            <div>
              <label class="block font-semibold text-slate-700 mb-1">Condición</label>
              <select
                v-model="charForm.condition"
                class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
              >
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

          <div
            v-if="changedCharacteristics.length"
            class="rounded-lg border border-indigo-200 bg-white p-3"
          >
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