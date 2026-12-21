<script setup>
import { computed } from 'vue'
import {
  formatEmployee,
  getAssetCustodian,
  getAssetCustodianId,
} from '../../composables/useTransactionCatalogs'

const props = defineProps({
  mode: { type: String, required: true },
  products: { type: Array, required: true },
  loadingProducts: { type: Boolean, default: false },
  selectedProductIds: { type: Array, required: true },
  primaryAsset: { type: Object, default: null },
  lockedCustodianId: { type: String, default: '' },
  lockedCustodianLabel: { type: String, default: '' },
  search: { type: String, default: '' },
})

const emit = defineEmits(['update:search', 'search', 'toggle'])

const isCharacteristics = computed(() => props.mode === 'characteristics')
const isReleaseOrTransfer = computed(() =>
  ['descargo', 'cambio_custodio'].includes(props.mode)
)

const assetRows = computed(() =>
  props.products.map((asset) => {
    const custId = getAssetCustodianId(asset)
    let disabled = false
    let disabledReason = ''

    if (props.mode === 'encargo' && custId) {
      disabled = true
      disabledReason = 'Ya tiene custodio asignado'
    } else if (isReleaseOrTransfer.value) {
      if (!custId) {
        disabled = true
        disabledReason = 'Sin custodio asignado'
      } else if (
        props.lockedCustodianId &&
        custId !== props.lockedCustodianId
      ) {
        disabled = true
        disabledReason = 'Pertenece a otro custodio'
      }
    }

    const custEmp = getAssetCustodian(asset)
    const dept =
      asset?.current_department ||
      asset?.department ||
      asset?.current_employee?.department

    return {
      asset,
      disabled,
      disabledReason,
      checked: isCharacteristics.value
        ? props.primaryAsset?.id === asset.id
        : props.selectedProductIds.includes(asset.id),
      custodianLabel: custEmp ? formatEmployee(custEmp) : 'Sin asignar',
      departmentLabel: dept
        ? [dept.name, dept.location].filter(Boolean).join(' — ') ||
          'Sin departamento'
        : 'Sin departamento',
      metaLabel:
        [
          asset.serial_number,
          asset.brand,
          asset.model,
          asset.color,
          asset.condition,
        ]
          .filter(Boolean)
          .join(' · ') || '-',
    }
  })
)
</script>

<template>
  <div class="space-y-2.5">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div class="text-xs font-semibold text-slate-700">
        {{
          isCharacteristics
            ? 'Busca y selecciona 1 bien para actualizar'
            : mode === 'encargo'
              ? 'Busca y selecciona bienes sin custodio asignado'
              : isReleaseOrTransfer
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
          v-if="isReleaseOrTransfer && lockedCustodianId"
          class="ml-2 rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700"
        >
          Custodio: {{ lockedCustodianLabel }}
        </span>
      </div>
      <div class="flex gap-2">
        <input
          :value="search"
          type="text"
          @input="emit('update:search', $event.target.value)"
          @keyup.enter="emit('search')"
          placeholder="Código ESBYE, serie, marca o modelo..."
          class="rounded-lg border border-slate-300 px-3 py-1.5 text-xs w-64"
        />
        <button
          type="button"
          @click="emit('search')"
          class="rounded-lg bg-slate-900 text-white px-3 py-1.5 text-xs font-semibold hover:bg-slate-800"
        >
          Buscar
        </button>
      </div>
    </div>

    <div
      class="max-h-56 overflow-y-auto rounded-lg border border-slate-200 divide-y divide-slate-100 text-xs"
    >
      <div v-if="loadingProducts" class="p-4 text-center text-slate-400">
        Buscando bienes...
      </div>
      <div
        v-else-if="!assetRows.length"
        class="p-4 text-center text-slate-400"
      >
        Sin bienes encontrados.
      </div>
      <label
        v-for="row in assetRows"
        :key="row.asset.id"
        class="flex items-center justify-between gap-3 p-3 transition"
        :class="[
          row.disabled
            ? 'bg-slate-50/80 opacity-55 cursor-not-allowed'
            : 'cursor-pointer hover:bg-slate-50',
          isCharacteristics && row.checked ? 'bg-indigo-50/70' : '',
        ]"
      >
        <div class="flex items-start gap-2.5">
          <input
            :type="isCharacteristics ? 'radio' : 'checkbox'"
            :name="isCharacteristics ? 'characteristic_asset' : undefined"
            :disabled="row.disabled"
            :checked="row.checked"
            @change="emit('toggle', row.asset)"
            class="mt-0.5 border-slate-300 text-indigo-600 disabled:cursor-not-allowed"
          />
          <div>
            <div class="font-semibold text-slate-900">
              <span class="font-mono text-indigo-700 mr-1.5">
                {{ row.asset.esbye_code || `#${row.asset.id}` }}
              </span>
              {{ row.asset.description }}
              <span
                v-if="row.disabledReason"
                class="ml-2 rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-medium text-slate-700"
              >
                {{ row.disabledReason }}
              </span>
            </div>
            <div class="text-[11px] text-slate-500">{{ row.metaLabel }}</div>
          </div>
        </div>
        <div class="text-right text-[11px] text-slate-600 shrink-0">
          <div>{{ row.custodianLabel }}</div>
          <div class="text-slate-400">{{ row.departmentLabel }}</div>
        </div>
      </label>
    </div>
  </div>
</template>