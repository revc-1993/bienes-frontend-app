<script setup>
import { computed } from 'vue'
import {
  formatEmployee,
  getAssetCustodian,
} from '../../composables/useTransactionCatalogs'

const CHAR_FIELDS = [
  ['brand', 'Marca'],
  ['model', 'Modelo'],
  ['serial_number', 'N° Serie'],
  ['color', 'Color'],
  ['condition', 'Condición'],
]

const props = defineProps({
  charForm: { type: Object, required: true },
  primaryAsset: { type: Object, default: null },
})

const emit = defineEmits(['update:charForm'])

const updateField = (key, value) => {
  emit('update:charForm', { ...props.charForm, [key]: value })
}

const hydrateFromAsset = (asset) => {
  emit('update:charForm', {
    brand: asset?.brand ?? '',
    model: asset?.model ?? '',
    serial_number: asset?.serial_number ?? '',
    color: asset?.color ?? '',
    condition: asset?.condition ?? 'BUENO',
    notes: '',
  })
}

const changedCharacteristics = computed(() => {
  const asset = props.primaryAsset
  if (!asset) return []

  return CHAR_FIELDS.filter(
    ([key]) =>
      String(props.charForm[key] ?? '').trim() !==
      String(asset[key] ?? '').trim()
  ).map(([key, label]) => ({
    key,
    label,
    from: asset[key] || '-',
    to: String(props.charForm[key] ?? '').trim() || '-',
  }))
})
</script>

<template>
  <section
    class="rounded-xl border border-indigo-200 bg-indigo-50/40 p-4 space-y-4 text-xs"
  >
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div>
        <h2 class="text-sm font-bold text-slate-900">
          Características a actualizar
        </h2>
        <p class="text-[11px] text-slate-600">
          Edición restringida a un solo bien; los custodios actuales no se
          modifican.
        </p>
      </div>
      <button
        v-if="primaryAsset"
        type="button"
        @click="hydrateFromAsset(primaryAsset)"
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
      <div
        class="rounded-lg border border-slate-200 bg-white p-3 flex flex-wrap items-center justify-between gap-2"
      >
        <div>
          <span class="font-mono font-bold text-indigo-700">
            {{ primaryAsset.esbye_code }}
          </span>
          <span class="ml-2 font-semibold text-slate-900">
            {{ primaryAsset.description }}
          </span>
        </div>
        <div class="text-[11px] text-slate-500">
          Custodio actual (sin cambios):
          <strong class="text-slate-700">
            {{ formatEmployee(getAssetCustodian(primaryAsset)) }}
          </strong>
        </div>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        <div>
          <label class="block font-semibold text-slate-700 mb-1">Marca</label>
          <input
            :value="charForm.brand"
            @input="updateField('brand', $event.target.value)"
            class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
          />
        </div>
        <div>
          <label class="block font-semibold text-slate-700 mb-1">Modelo</label>
          <input
            :value="charForm.model"
            @input="updateField('model', $event.target.value)"
            class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
          />
        </div>
        <div>
          <label class="block font-semibold text-slate-700 mb-1">
            N° de Serie
          </label>
          <input
            :value="charForm.serial_number"
            @input="updateField('serial_number', $event.target.value)"
            class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono"
          />
        </div>
        <div>
          <label class="block font-semibold text-slate-700 mb-1">Color</label>
          <input
            :value="charForm.color"
            @input="updateField('color', $event.target.value)"
            class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
          />
        </div>
        <div>
          <label class="block font-semibold text-slate-700 mb-1">
            Condición
          </label>
          <select
            :value="charForm.condition"
            @change="updateField('condition', $event.target.value)"
            class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
          >
            <option value="BUENO">BUENO</option>
            <option value="REGULAR">REGULAR</option>
            <option value="MALO">MALO</option>
          </select>
        </div>
        <div>
          <label class="block font-semibold text-slate-700 mb-1">
            Observaciones del cambio
          </label>
          <input
            :value="charForm.notes"
            @input="updateField('notes', $event.target.value)"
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
</template>