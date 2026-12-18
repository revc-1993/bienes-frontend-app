<script setup>
import { onMounted, ref } from 'vue'

const STORAGE_KEY = 'rackflash_lite_settings'

const settings = ref({
  system_title: 'Rackflash Lite 2026',
  institution_name: 'Dirección Provincial / EOD',
  currency_symbol: '$',
  esbye_prefix: 'ESBYE-LOTE-',
})
const saved = ref(false)

onMounted(() => {
  const raw = localStorage.getItem(STORAGE_KEY)
  if (raw) {
    try {
      settings.value = { ...settings.value, ...JSON.parse(raw) }
    } catch {
      // Ignorado
    }
  }
})

const saveSettings = () => {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(settings.value))
  saved.value = true
  setTimeout(() => {
    saved.value = false
  }, 2500)
}
</script>

<template>
  <div class="space-y-4 max-w-3xl">
    <div>
      <h1 class="text-lg font-bold text-slate-900">Ajustes del Sistema</h1>
      <p class="text-xs text-slate-500">Parámetros visuales y de referencia para actas y regularización</p>
    </div>

    <div v-if="saved" class="p-3 rounded-lg bg-emerald-50 text-emerald-700 text-xs">
      Ajustes guardados localmente.
    </div>

    <form @submit.prevent="saveSettings" class="bg-white rounded-lg border border-slate-200 p-6 space-y-4 text-xs">
      <div>
        <label class="block font-semibold text-slate-700 mb-1">Título del Sistema</label>
        <input v-model="settings.system_title" type="text" class="w-full rounded-lg border border-slate-300 px-3 py-2" />
      </div>

      <div>
        <label class="block font-semibold text-slate-700 mb-1">Nombre de la Institución / EOD</label>
        <input v-model="settings.institution_name" type="text" class="w-full rounded-lg border border-slate-300 px-3 py-2" />
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label class="block font-semibold text-slate-700 mb-1">Símbolo de Moneda</label>
          <input v-model="settings.currency_symbol" type="text" class="w-full rounded-lg border border-slate-300 px-3 py-2" />
        </div>

        <div>
          <label class="block font-semibold text-slate-700 mb-1">Prefijo de Referencia ESBYE</label>
          <input v-model="settings.esbye_prefix" type="text" class="w-full rounded-lg border border-slate-300 px-3 py-2" />
        </div>
      </div>

      <div class="flex justify-end pt-2">
        <button type="submit" class="rounded-lg bg-indigo-600 text-white px-4 py-2 font-semibold hover:bg-indigo-700">
          Guardar Ajustes
        </button>
      </div>
    </form>
  </div>
</template>