<script setup>
import { computed } from 'vue'

const props = defineProps({
  page: { type: Number, required: true },
  lastPage: { type: Number, required: true },
  total: { type: Number, required: true },
  perPage: { type: Number, default: 15 },
  from: { type: Number, default: 0 },
  to: { type: Number, default: 0 },
  loading: { type: Boolean, default: false },
  perPageOptions: { type: Array, default: () => [10, 15, 25, 50] },
  showJump: { type: Boolean, default: false },
})

const emit = defineEmits(['update:page', 'update:perPage'])

const totalPages = computed(() => Math.max(1, Number(props.lastPage) || 1))
const currentPage = computed(() =>
  Math.min(Math.max(1, Number(props.page) || 1), totalPages.value)
)

const visiblePages = computed(() => {
  const delta = 2
  const pages = []

  const start = Math.max(1, currentPage.value - delta)
  const end = Math.min(totalPages.value, currentPage.value + delta)

  if (start > 1) {
    pages.push(1)
    if (start > 2) pages.push('...')
  }

  for (let i = start; i <= end; i += 1) {
    pages.push(i)
  }

  if (end < totalPages.value) {
    if (end < totalPages.value - 1) pages.push('...')
    pages.push(totalPages.value)
  }

  return pages
})

const goTo = (target) => {
  if (props.loading || typeof target !== 'number') return
  const clamped = Math.min(Math.max(1, target), totalPages.value)
  if (clamped === currentPage.value) return
  emit('update:page', clamped)
}

const onPerPageChange = (event) => {
  const value = Number(event.target.value)
  if (!value || value === props.perPage) return
  emit('update:perPage', value)
}

const onJumpChange = (event) => {
  const value = Number(event.target.value)
  if (!Number.isFinite(value) || value < 1) return
  goTo(Math.trunc(value))
  event.target.value = ''
}
</script>

<template>
  <div
    class="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-t border-slate-200 bg-slate-50/60 text-xs"
  >
    <!-- Resumen y tamaño de página -->
    <div class="flex flex-wrap items-center gap-3 text-slate-600">
      <span>
        Mostrando
        <strong class="text-slate-900">{{ total ? from || 0 : 0 }}</strong>–<strong class="text-slate-900">{{ total ? to || 0 : 0 }}</strong>
        de <strong class="text-slate-900">{{ total || 0 }}</strong>
      </span>

      <label class="inline-flex items-center gap-1.5">
        <span class="text-slate-500">Filas:</span>
        <select
          :value="perPage"
          :disabled="loading"
          @change="onPerPageChange"
          class="rounded-md border border-slate-300 bg-white px-2 py-1 text-xs text-slate-700 focus:border-indigo-500 focus:outline-none"
        >
          <option v-for="opt in perPageOptions" :key="opt" :value="opt">
            {{ opt }}
          </option>
        </select>
      </label>
    </div>

    <!-- Controles de navegación -->
    <div class="flex flex-wrap items-center gap-1">
      <button
        type="button"
        :disabled="loading || currentPage <= 1"
        @click="goTo(1)"
        title="Primera página"
        class="rounded-md border border-slate-300 bg-white px-2 py-1 font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed"
      >
        «
      </button>

      <button
        type="button"
        :disabled="loading || currentPage <= 1"
        @click="goTo(currentPage - 1)"
        class="rounded-md border border-slate-300 bg-white px-2.5 py-1 font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed"
      >
        Anterior
      </button>

      <template v-for="(item, idx) in visiblePages" :key="`${item}-${idx}`">
        <span v-if="item === '...'" class="px-1.5 text-slate-400 select-none">…</span>
        <button
          v-else
          type="button"
          :disabled="loading"
          @click="goTo(item)"
          class="min-w-7 rounded-md border px-2 py-1 font-semibold transition disabled:cursor-not-allowed"
          :class="
            item === currentPage
              ? 'border-indigo-600 bg-indigo-600 text-white'
              : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
          "
        >
          {{ item }}
        </button>
      </template>

      <button
        type="button"
        :disabled="loading || currentPage >= totalPages"
        @click="goTo(currentPage + 1)"
        class="rounded-md border border-slate-300 bg-white px-2.5 py-1 font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed"
      >
        Siguiente
      </button>

      <button
        type="button"
        :disabled="loading || currentPage >= totalPages"
        @click="goTo(totalPages)"
        title="Última página"
        class="rounded-md border border-slate-300 bg-white px-2 py-1 font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed"
      >
        »
      </button>

      <label v-if="showJump && totalPages > 1" class="ml-2 inline-flex items-center gap-1 text-slate-500">
        <span>Ir:</span>
        <input
          type="number"
          min="1"
          :max="totalPages"
          :disabled="loading"
          @keydown.enter="onJumpChange"
          placeholder="#"
          class="w-14 rounded-md border border-slate-300 bg-white px-2 py-1 text-xs text-slate-700 focus:border-indigo-500 focus:outline-none"
        />
      </label>
    </div>
  </div>
</template>