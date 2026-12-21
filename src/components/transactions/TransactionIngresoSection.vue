<script setup>
import { computed, ref } from 'vue'
import { formatCategory } from '../../composables/useTransactionCatalogs'

const props = defineProps({
  items: { type: Array, required: true },
  categories: { type: Array, required: true },
  categoryById: { type: Object, required: true },
  loadingCategories: { type: Boolean, default: false },
})

const emit = defineEmits(['update:items', 'error'])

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

const ingresoTotalValue = computed(() =>
  props.items.reduce((sum, it) => sum + Number(it.price_in || 0), 0)
)

const getCategoryNameById = (categoryId) =>
  formatCategory(props.categoryById.get(String(categoryId)))

const addIngresoItem = () => {
  emit('error', '')
  const categoryId = draftItem.value.category_id
  const desc = String(draftItem.value.description ?? '').trim()
  const code = String(draftItem.value.esbye_code ?? '').trim()

  if (!categoryId) {
    emit('error', 'Selecciona la categoría del bien antes de agregarlo.')
    return
  }
  if (!desc && !code) {
    emit(
      'error',
      'Ingresa al menos el código ESBYE o la descripción del bien para agregarlo.'
    )
    return
  }

  const next = [
    ...props.items,
    {
      category_id: Number(categoryId),
      esbye_code: code || null,
      description: desc || null,
      price_in: Number(draftItem.value.price_in || 0),
      brand: String(draftItem.value.brand ?? '').trim() || null,
      model: String(draftItem.value.model ?? '').trim() || null,
      serial_number: String(draftItem.value.serial_number ?? '').trim() || null,
      color: String(draftItem.value.color ?? '').trim() || null,
      condition: draftItem.value.condition || 'BUENO',
    },
  ]

  emit('update:items', next)
  draftItem.value = createEmptyIngresoItem()
}

const removeIngresoItem = (index) => {
  const next = props.items.filter((_, idx) => idx !== index)
  emit('update:items', next)
}
</script>

<template>
  <div class="space-y-3 text-xs">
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
          <tr v-if="!items.length">
            <td colspan="9" class="py-3 px-3 text-center text-slate-400">
              No has agregado bienes a la lista. Selecciona la categoría, ingresa
              cada bien 1 a 1 y pulsa "+ Agregar" (o llena los campos si es 1 solo
              bien).
            </td>
          </tr>
          <tr v-for="(it, idx) in items" :key="idx">
            <td class="py-2 px-3">{{ idx + 1 }}</td>
            <td class="py-2 px-3 text-slate-700">
              {{ getCategoryNameById(it.category_id) }}
            </td>
            <td class="py-2 px-3 font-mono text-indigo-700">
              {{ it.esbye_code || '—' }}
            </td>
            <td class="py-2 px-3 font-medium text-slate-900">
              {{ it.description || '—' }}
            </td>
            <td class="py-2 px-3 text-slate-600">
              {{ [it.brand, it.model].filter(Boolean).join(' / ') || '—' }}
            </td>
            <td class="py-2 px-3 text-slate-600">
              {{
                [it.serial_number, it.color].filter(Boolean).join(' · ') || '—'
              }}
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
        <tfoot
          v-if="items.length"
          class="bg-slate-50 font-semibold text-slate-800"
        >
          <tr>
            <td colspan="7" class="py-2 px-3 text-right">
              Total bienes ({{ items.length }}):
            </td>
            <td class="py-2 px-3 text-right">
              ${{ ingresoTotalValue.toFixed(2) }}
            </td>
            <td />
          </tr>
        </tfoot>
      </table>
    </div>
  </div>
</template>