<script setup>
import { ref, onMounted } from 'vue'
import api from '../api/axios'

const pendingEsbye = ref(0)
const totalTransactions = ref(0)

onMounted(async () => {
  try {
    const [pendingRes, allRes] = await Promise.all([
      api.get('/transactions', { params: { registered_esbye: 0, per_page: 1 } }),
      api.get('/transactions', { params: { per_page: 1 } }),
    ])
    pendingEsbye.value = pendingRes.data.total ?? 0
    totalTransactions.value = allRes.data.total ?? 0
  } catch (e) {
    console.error(e)
  }
})
</script>

<template>
  <div class="space-y-6">
    <div>
      <h2 class="text-xl font-bold text-slate-900">Panel principal</h2>
      <p class="text-sm text-slate-500">Resumen operativo y accesos rápidos</p>
    </div>

    <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
      <div class="bg-white rounded-xl border border-slate-200 p-5">
        <div class="text-sm text-slate-500">Total de transacciones</div>
        <div class="text-3xl font-bold text-slate-900 mt-2">{{ totalTransactions }}</div>
      </div>

      <div class="bg-white rounded-xl border border-slate-200 p-5">
        <div class="text-sm text-slate-500">Pendientes de ESBYE</div>
        <div class="text-3xl font-bold text-amber-600 mt-2">{{ pendingEsbye }}</div>
      </div>

      <router-link
        to="/esbye"
        class="bg-indigo-600 text-white rounded-xl p-5 flex flex-col justify-between hover:bg-indigo-700 transition"
      >
        <div class="text-sm text-indigo-100">Acción rápida</div>
        <div class="text-lg font-semibold mt-2">Regularizar transacciones ESBYE &rarr;</div>
      </router-link>
    </div>
  </div>
</template>