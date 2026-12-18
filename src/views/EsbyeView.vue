<script setup>
import { ref, onMounted } from 'vue'
import api from '../api/axios'

const transactions = ref([])
const selectedIds = ref([])
const reference = ref('')
const loading = ref(false)
const message = ref('')

const fetchPending = async () => {
  loading.value = true
  try {
    const { data } = await api.get('/transactions', {
      params: { registered_esbye: 0, per_page: 50 },
    })
    transactions.value = data.data || []
  } finally {
    loading.value = false
  }
}

const regularize = async () => {
  if (!selectedIds.value.length) return
  message.value = ''
  const { data } = await api.patch('/transactions/esbye-regularization', {
    transaction_ids: selectedIds.value,
    registered_esbye: true,
    esbye_reference: reference.value || undefined,
  })
  message.value = data.message || 'Regularización aplicada.'
  selectedIds.value = []
  reference.value = ''
  await fetchPending()
}

onMounted(fetchPending)
</script>

<template>
  <div class="space-y-4">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h2 class="text-xl font-bold text-slate-900">Regularización ESBYE</h2>
        <p class="text-sm text-slate-500">Transacciones pendientes por registrar en ESBYE</p>
      </div>

      <div class="flex items-center gap-2">
        <input
          v-model="reference"
          type="text"
          placeholder="Referencia / Lote ESBYE (opcional)"
          class="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
        />
        <button
          @click="regularize"
          :disabled="!selectedIds.length"
          class="rounded-lg bg-emerald-600 text-white px-4 py-2 text-sm font-medium hover:bg-emerald-700 disabled:opacity-50"
        >
          Marcar registradas ({{ selectedIds.length }})
        </button>
      </div>
    </div>

    <div v-if="message" class="p-3 rounded-lg bg-emerald-50 text-emerald-700 text-sm">
      {{ message }}
    </div>

    <div class="bg-white rounded-xl border border-slate-200 overflow-x-auto">
      <table class="w-full text-sm text-left">
        <thead class="bg-slate-50 text-slate-600 border-b border-slate-200">
          <tr>
            <th class="p-3 w-10"></th>
            <th class="p-3">Documento</th>
            <th class="p-3">Tipo</th>
            <th class="p-3">Fecha</th>
            <th class="p-3">Motivo</th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="!loading && !transactions.length">
            <td colspan="5" class="p-6 text-center text-slate-500">
              No hay transacciones pendientes de regularizar.
            </td>
          </tr>
          <tr
            v-for="tx in transactions"
            :key="tx.id"
            class="border-b border-slate-100 hover:bg-slate-50"
          >
            <td class="p-3">
              <input type="checkbox" :value="tx.id" v-model="selectedIds" />
            </td>
            <td class="p-3 font-medium text-slate-900">{{ tx.document_number }}</td>
            <td class="p-3">{{ tx.transaction_type?.name }}</td>
            <td class="p-3">{{ tx.transaction_date?.slice(0, 10) }}</td>
            <td class="p-3 text-slate-600">{{ tx.reason }}</td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>