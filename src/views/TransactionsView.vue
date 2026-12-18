<script setup>
import { ref, onMounted } from 'vue'
import api from '../api/axios'

const transactions = ref([])
const documentNumber = ref('')
const typeCode = ref('')
const loading = ref(false)
const error = ref('')
const downloadingId = ref(null)

const fetchTransactions = async () => {
  loading.value = true
  error.value = ''
  try {
    const params = { per_page: 20 }
    if (documentNumber.value.trim()) {
      params.document_number = documentNumber.value.trim()
    }
    if (typeCode.value) {
      params.type_code = typeCode.value
    }

    const { data } = await api.get('/transactions', { params })
    transactions.value = data.data || []
  } catch (e) {
    error.value = e.response?.data?.message || 'No se pudieron cargar las transacciones.'
  } finally {
    loading.value = false
  }
}

const downloadPdf = async (tx) => {
  downloadingId.value = tx.id
  error.value = ''
  try {
    const response = await api.get(`/transactions/${tx.id}/pdf`, {
      responseType: 'blob',
    })
    const url = window.URL.createObjectURL(new Blob([response.data], { type: 'application/pdf' }))
    const link = document.createElement('a')
    link.href = url
    link.setAttribute('download', `acta-${tx.document_number || tx.id}.pdf`)
    document.body.appendChild(link)
    link.click()
    link.remove()
    window.URL.revokeObjectURL(url)
  } catch (e) {
    error.value = e.response?.data?.message || 'No se pudo descargar el acta en PDF.'
  } finally {
    downloadingId.value = null
  }
}

onMounted(fetchTransactions)
</script>

<template>
  <div class="space-y-4">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h2 class="text-xl font-bold text-slate-900">Transacciones</h2>
        <p class="text-sm text-slate-500">Consulta de movimientos y descarga de actas en PDF</p>
      </div>

      <div class="flex flex-wrap items-center gap-2">
        <input
          v-model="documentNumber"
          type="text"
          placeholder="Nro. documento..."
          class="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
        />
        <select
          v-model="typeCode"
          class="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
        >
          <option value="">Todos los tipos</option>
          <option value="INGRESO">Ingreso</option>
          <option value="ENCARGO">Encargo</option>
          <option value="DESCARGO">Descargo</option>
          <option value="AJUSTE">Ajuste</option>
          <option value="CAMBIO_CUSTODIO">Cambio de custodio</option>
        </select>
        <button
          @click="fetchTransactions"
          class="rounded-lg bg-indigo-600 text-white px-4 py-2 text-sm font-medium hover:bg-indigo-700 transition"
        >
          Buscar
        </button>
      </div>
    </div>

    <div v-if="error" class="p-3 rounded-lg bg-red-50 text-red-700 text-sm">
      {{ error }}
    </div>

    <div class="bg-white rounded-xl border border-slate-200 overflow-x-auto">
      <table class="w-full text-sm text-left">
        <thead class="bg-slate-50 text-slate-600 border-b border-slate-200">
          <tr>
            <th class="p-3">Documento</th>
            <th class="p-3">Tipo</th>
            <th class="p-3">Fecha</th>
            <th class="p-3">ESBYE</th>
            <th class="p-3">Motivo</th>
            <th class="p-3 text-right">Acta</th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="!loading && !transactions.length">
            <td colspan="6" class="p-6 text-center text-slate-500">
              No se encontraron transacciones.
            </td>
          </tr>
          <tr
            v-for="tx in transactions"
            :key="tx.id"
            class="border-b border-slate-100 hover:bg-slate-50"
          >
            <td class="p-3 font-medium text-slate-900">{{ tx.document_number }}</td>
            <td class="p-3">{{ tx.transaction_type?.name || tx.transaction_type?.code }}</td>
            <td class="p-3">{{ tx.transaction_date?.slice(0, 10) }}</td>
            <td class="p-3">
              <span
                class="px-2 py-0.5 rounded text-xs font-medium"
                :class="tx.registered_esbye
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'bg-amber-100 text-amber-800'"
              >
                {{ tx.registered_esbye ? 'Registrado' : 'Pendiente' }}
              </span>
            </td>
            <td class="p-3 text-slate-600">{{ tx.reason }}</td>
            <td class="p-3 text-right">
              <button
                @click="downloadPdf(tx)"
                :disabled="downloadingId === tx.id"
                class="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50"
              >
                {{ downloadingId === tx.id ? 'Descargando...' : 'PDF' }}
              </button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>