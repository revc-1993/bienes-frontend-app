<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import api from '../api/axios'
import { useTransactionCatalogs } from '../composables/useTransactionCatalogs'
import TransactionCustodianSection from '../components/transactions/TransactionCustodianSection.vue'
import TransactionIngresoSection from '../components/transactions/TransactionIngresoSection.vue'
import TransactionAssetSelector from '../components/transactions/TransactionAssetSelector.vue'
import TransactionCharacteristicsPanel from '../components/transactions/TransactionCharacteristicsPanel.vue'

const MODES = [
  { key: 'ingreso', label: 'Ingreso (nuevo)' },
  { key: 'ajuste', label: 'Ajuste' },
  { key: 'encargo', label: 'Encargo' },
  { key: 'descargo', label: 'Descargo' },
  { key: 'cambio_custodio', label: 'Cambio de custodio' },
  { key: 'characteristics', label: 'Cambio de características' },
]

const CHAR_FIELDS = ['brand', 'model', 'serial_number', 'color', 'condition']

const route = useRoute()
const router = useRouter()

const mode = ref('ingreso')
const submitting = ref(false)
const error = ref('')
const success = ref('')

const form = ref({
  transaction_date: new Date().toISOString().slice(0, 10),
  reason: '',
  notes: '',
  origin_employee_id: '',
  destination_employee_id: '',
})

const ingresoItems = ref([])
const charForm = ref({
  brand: '',
  model: '',
  serial_number: '',
  color: '',
  condition: 'BUENO',
  notes: '',
})

const catalogs = useTransactionCatalogs({
  mode,
  onError: (msg) => {
    error.value = msg
  },
})

const isCharacteristics = computed(() => mode.value === 'characteristics')
const isReleaseOrTransfer = computed(() =>
  ['descargo', 'cambio_custodio'].includes(mode.value)
)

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

watch(catalogs.primaryAsset, (asset, prev) => {
  if (isCharacteristics.value && asset && asset.id !== prev?.id) {
    hydrateCharFormFromAsset(asset)
  }
})

watch(catalogs.lockedCustodianId, (newCustId) => {
  if (mode.value === 'cambio_custodio' && newCustId) {
    form.value.origin_employee_id = Number(newCustId)
  }
})

watch(mode, (newMode) => {
  error.value = ''
  success.value = ''
  catalogs.reconcileSelectionForMode(newMode, (custId) => {
    form.value.origin_employee_id = custId ? Number(custId) : ''
  })
  if (newMode === 'characteristics' && catalogs.primaryAsset.value) {
    hydrateCharFormFromAsset(catalogs.primaryAsset.value)
  }
})

const handleToggleProduct = (asset) => {
  catalogs.toggleProductSelection(asset, (custId) => {
    form.value.origin_employee_id = custId ? Number(custId) : ''
  })
  if (isCharacteristics.value) {
    hydrateCharFormFromAsset(catalogs.primaryAsset.value)
  }
}

const buildCharacteristicsPayload = () => {
  const payload = {}
  const asset = catalogs.primaryAsset.value
  for (const key of CHAR_FIELDS) {
    const val = String(charForm.value[key] ?? '').trim()
    const current = String(asset?.[key] ?? '').trim()
    if (val !== '' && val !== current) payload[key] = val
  }
  const notes = String(charForm.value.notes ?? '').trim()
  if (notes !== '') payload.notes = notes
  return payload
}

const buildIngresoItemsPayload = () =>
  ingresoItems.value.map((it) => {
    const price = Number(it.price_in || 0)
    return {
      category_id: Number(it.category_id),
      esbye_code: it.esbye_code,
      description: it.description,
      price_in: price,
      unit_price: price,
      brand: it.brand,
      model: it.model,
      serial_number: it.serial_number,
      color: it.color,
      condition: it.condition || 'BUENO',
    }
  })

const validateSubmit = () => {
  if (!form.value.reason.trim()) return 'El motivo (reason) es obligatorio.'

  if (isCharacteristics.value) {
    if (catalogs.selectedProductIds.value.length !== 1 || !catalogs.primaryAsset.value) {
      return 'El cambio de características solo se puede realizar a 1 solo bien.'
    }
    if (!Object.keys(buildCharacteristicsPayload()).length) {
      return 'Modifica al menos una característica o agrega observaciones antes de registrar.'
    }
    return ''
  }

  if (mode.value === 'encargo') {
    if (!form.value.destination_employee_id) {
      return 'Debes seleccionar un custodio de destino para el encargo.'
    }
    if (catalogs.selectedAssets.value.some(catalogs.isAssetAssigned)) {
      return 'Solo se pueden encargar bienes que no tengan funcionario asignado.'
    }
  }

  if (
    mode.value === 'descargo' &&
    catalogs.selectedAssets.value.some((a) => !catalogs.isAssetAssigned(a))
  ) {
    return 'No se puede descargar un bien que no tiene custodio asignado.'
  }

  if (isReleaseOrTransfer.value && catalogs.selectedAssets.value.length) {
    if (
      mode.value === 'cambio_custodio' &&
      catalogs.selectedAssets.value.some((a) => !catalogs.isAssetAssigned(a))
    ) {
      return 'En cambio de custodio solo se pueden escoger bienes que tengan un custodio actual.'
    }
    const custodians = new Set(
      catalogs.selectedAssets.value
        .map(catalogs.getAssetCustodianId)
        .filter(Boolean)
    )
    if (custodians.size > 1) {
      return 'Solo se pueden seleccionar bienes correspondientes a un solo custodio actual.'
    }
  }

  if (mode.value === 'cambio_custodio' && !form.value.destination_employee_id) {
    return 'Debes seleccionar el nuevo custodio de destino para el cambio de custodio.'
  }

  if (!catalogs.selectedProductIds.value.length && mode.value !== 'ingreso') {
    return 'Selecciona al menos un bien.'
  }

  return ''
}

const submitTransaction = async () => {
  error.value = ''
  success.value = ''

  const validationError = validateSubmit()
  if (validationError) {
    error.value = validationError
    return
  }

  const baseHeader = {
    transaction_date: form.value.transaction_date,
    reason: form.value.reason.trim(),
    notes: form.value.notes.trim() || null,
  }

  let endpoint = ''
  let payload = null
  let fallbackMessage = 'Transacción registrada correctamente.'

  if (isCharacteristics.value) {
    endpoint = '/transactions/cambio-caracteristicas'
    payload = {
      ...baseHeader,
      product_ids: [catalogs.primaryAsset.value.id],
      characteristics: buildCharacteristicsPayload(),
    }
    fallbackMessage = 'Cambio de características registrado correctamente.'
  } else if (mode.value === 'encargo') {
    endpoint = '/transactions/encargos'
    payload = {
      ...baseHeader,
      destination_employee_id: Number(form.value.destination_employee_id),
      product_ids: catalogs.selectedProductIds.value,
    }
    fallbackMessage = 'Encargo registrado correctamente.'
  } else if (mode.value === 'descargo') {
    endpoint = '/transactions/descargos'
    payload = {
      ...baseHeader,
      origin_employee_id: catalogs.lockedCustodianId.value
        ? Number(catalogs.lockedCustodianId.value)
        : form.value.origin_employee_id || null,
      product_ids: catalogs.selectedProductIds.value,
    }
    fallbackMessage = 'Descargo registrado correctamente.'
  } else if (mode.value === 'cambio_custodio') {
    const previousEmployeeId = catalogs.lockedCustodianId.value
      ? Number(catalogs.lockedCustodianId.value)
      : form.value.origin_employee_id
        ? Number(form.value.origin_employee_id)
        : null
    const newEmployeeId = Number(form.value.destination_employee_id)

    endpoint = '/transactions/cambios-custodio'
    payload = {
      ...baseHeader,
      previous_employee_id: previousEmployeeId,
      new_employee_id: newEmployeeId,
      origin_employee_id: previousEmployeeId,
      destination_employee_id: newEmployeeId,
      product_ids: catalogs.selectedProductIds.value,
      generate_acts: ['descargo', 'encargo'],
    }
    fallbackMessage =
      'Cambio de custodio registrado correctamente (actas de descargo y encargo).'
  } else if (mode.value === 'ajuste') {
    endpoint = '/transactions/ajustes'
    payload = {
      ...baseHeader,
      origin_employee_id: form.value.origin_employee_id || null,
      destination_employee_id: form.value.destination_employee_id || null,
      product_ids: catalogs.selectedProductIds.value,
    }
    fallbackMessage = 'Ajuste registrado correctamente.'
  } else {
    const items = buildIngresoItemsPayload()
    if (!items.length) {
      error.value =
        'Selecciona la categoría y agrega al menos un bien a la lista de ingreso.'
      return
    }
    const first = items[0]
    endpoint = '/transactions/ingresos'
    payload = {
      ...baseHeader,
      origin_employee_id: form.value.origin_employee_id || null,
      destination_employee_id: form.value.destination_employee_id || null,
      items,
      category_id: first.category_id,
      esbye_code: first.esbye_code,
      description: first.description,
      price_in: first.price_in,
      brand: first.brand,
      model: first.model,
      serial_number: first.serial_number,
      color: first.color,
      condition: first.condition,
    }
    fallbackMessage = 'Ingreso registrado correctamente.'
  }

  submitting.value = true
  try {
    const { data } = await api.post(endpoint, payload)
    success.value = data?.message || fallbackMessage
    setTimeout(() => router.push('/transactions'), 700)
  } catch (e) {
    error.value =
      e.response?.data?.message || 'No se pudo registrar la transacción.'
  } finally {
    submitting.value = false
  }
}

onMounted(async () => {
  const queryType = String(route.query.type || route.query.mode || '').toLowerCase()
  if (MODES.some((m) => m.key === queryType)) mode.value = queryType

  await Promise.all([
    catalogs.fetchEmployees(),
    catalogs.fetchCategories(),
    catalogs.fetchProducts(),
  ])

  if (route.query.product_id) {
    await catalogs.loadInitialProductFromQuery(route.query.product_id, (custId) => {
      form.value.origin_employee_id = Number(custId)
    })
    if (isCharacteristics.value && catalogs.primaryAsset.value) {
      hydrateCharFormFromAsset(catalogs.primaryAsset.value)
    }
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
      <div class="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
        <div>
          <label class="block font-semibold text-slate-700 mb-1">Fecha de transacción</label>
          <input v-model="form.transaction_date" type="date" class="w-full rounded-lg border border-slate-300 px-3 py-2" />
        </div>
        <div>
          <label class="block font-semibold text-slate-700 mb-1">Motivo (reason)</label>
          <input v-model="form.reason" type="text" placeholder="Ej. Corrección de serie o condición por acta" class="w-full rounded-lg border border-slate-300 px-3 py-2" />
        </div>
        <div>
          <label class="block font-semibold text-slate-700 mb-1">Notas (notes)</label>
          <input v-model="form.notes" type="text" placeholder="Observaciones adicionales" class="w-full rounded-lg border border-slate-300 px-3 py-2" />
        </div>
      </div>

      <TransactionCustodianSection
        :mode="mode"
        :employees="catalogs.employees.value"
        :employee-by-id="catalogs.employeeById.value"
        :locked-custodian-id="catalogs.lockedCustodianId.value"
        v-model:origin-employee-id="form.origin_employee_id"
        v-model:destination-employee-id="form.destination_employee_id"
      />

      <TransactionIngresoSection
        v-if="mode === 'ingreso'"
        v-model:items="ingresoItems"
        :categories="catalogs.categories.value"
        :category-by-id="catalogs.categoryById.value"
        :loading-categories="catalogs.loadingCategories.value"
        @error="(msg) => (error = msg)"
      />

      <TransactionAssetSelector
        v-if="mode !== 'ingreso'"
        :mode="mode"
        :products="catalogs.products.value"
        :loading-products="catalogs.loadingProducts.value"
        :selected-product-ids="catalogs.selectedProductIds.value"
        :primary-asset="catalogs.primaryAsset.value"
        :locked-custodian-id="catalogs.lockedCustodianId.value"
        :locked-custodian-label="catalogs.lockedCustodianLabel.value"
        v-model:search="catalogs.productSearch.value"
        @search="catalogs.fetchProducts"
        @toggle="handleToggleProduct"
      />

      <TransactionCharacteristicsPanel
        v-if="isCharacteristics"
        v-model:char-form="charForm"
        :primary-asset="catalogs.primaryAsset.value"
      />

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