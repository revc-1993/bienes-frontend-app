<script setup>
import { computed, onMounted, ref } from 'vue'
import api from '../api/axios'
import TablePagination from '../components/TablePagination.vue'

const transactions = ref([])
const selectedIds = ref([])
const reference = ref('')
const loading = ref(false)
const submitting = ref(false)
const message = ref('')
const error = ref('')

const pagination = ref({
  current_page: 1,
  last_page: 1,
  per_page: 25,
  total: 0,
  from: 0,
  to: 0,
})

const allPageSelected = computed(() => {
  if (!transactions.value.length) return false
  return transactions.value.every((tx) => selectedIds.value.includes(tx.id))
})

const toggleSelectAllPage = () => {
  if (allPageSelected.value) {
    const pageIds = new Set(transactions.value.map((tx) => tx.id))
    selectedIds.value = selectedIds.value.filter((id) => !pageIds.has(id))
    return
  }
  const merged = new Set([...selectedIds.value, ...transactions.value.map((tx) => tx.id)])
  selectedIds.value = Array.from(merged)
}

const fetchPending = async (targetPage = pagination.value.current_page) => {
  loading.value = true
  error.value = ''
  try {
    const { data } = await api.get('/transactions', {
      params: {
        registered_esbye: 0,
        page: targetPage,
        per_page: pagination.value.per_page,
      },
    })
    const list = Array.isArray(data?.data) ? data.data : []
    const meta = data?.meta || data

    transactions.value = list
    pagination.value = {
      current_page: Number(meta?.current_page ?? targetPage) || 1,
      last_page: Number(meta?.last_page ?? 1) || 1,
      per_page: Number(meta?.per_page ?? pagination.value.per_page) || 25,
      total: Number(meta?.total ?? list.length) || 0,
      from: Number(meta?.from ?? (list.length ? 1 : 0)) || 0,
      to: Number(meta?.to ?? list.length) || 0,
    }
  } catch (e) {
    error.value = e.response?.data?.message || 'No se pudieron cargar las transacciones pendientes.'
  } finally {
    loading.value = false
  }
}

const onPageChange = (newPage) => fetchPending(newPage)

const onPerPageChange = (newPerPage) => {
  pagination.value.per_page = newPerPage
  fetchPending(1)
}

const regularize = async () => {
  if (!selectedIds.value.length || submitting.value) return
  message.value = ''
  error.value = ''
  submitting.value = true
  try {
    const { data } = await api.patch('/transactions/esbye-regularization', {
      transaction_ids: selectedIds.value,
      registered_esbye: true,
      esbye_reference: reference.value || undefined,
    })
    message.value = data.message || 'Regularización aplicada.'
    selectedIds.value = []
    reference.value = ''
    await fetchPending(pagination.value.current_page)
  } catch (e) {
    error.value = e.response?.data?.message || 'No se pudo aplicar la regularización.'
  } finally {
    submitting.value = false
  }
}

onMounted(() => fetchPending(1))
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
          type="button"
          @click="regularize"
          :disabled="!selectedIds.length || submitting"
          class="rounded-lg bg-emerald-600 text-white px-4 py-2 text-sm font-medium hover:bg-emerald-700 disabled:opacity-50"
        >
          {{ submitting ? 'Aplicando...' : `Marcar registradas (${selectedIds.length})` }}
        </button>
      </div>
    </div>

    <div v-if="message" class="p-3 rounded-lg bg-emerald-50 text-emerald-700 text-sm">
      {{ message }}
    </div>
    <div v-if="error" class="p-3 rounded-lg bg-red-50 text-red-700 text-sm">
      {{ error }}
    </div>

    <div class="bg-white rounded-xl border border-slate-200 overflow-hidden">
      <div class="overflow-x-auto">
        <table class="w-full text-sm text-left">
          <thead class="bg-slate-50 text-slate-600 border-b border-slate-200">
            <tr>
              <th class="p-3 w-10">
                <input
                  type="checkbox"
                  :checked="allPageSelected"
                  :disabled="!transactions.length"
                  @change="toggleSelectAllPage"
                  title="Seleccionar todos en esta página"
                />
              </th>
              <th class="p-3">Documento</th>
              <th class="p-3">Tipo</th>
              <th class="p-3">Fecha</th>
              <th class="p-3">Motivo</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="loading">
              <td colspan="5" class="p-6 text-center text-slate-400">
                Cargando transacciones pendientes...
              </td>
            </tr>
            <tr v-else-if="!transactions.length">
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

      <TablePagination
        :page="pagination.current_page"
        :last-page="pagination.last_page"
        :total="pagination.total"
        :per-page="pagination.per_page"
        :from="pagination.from"
        :to="pagination.to"
        :loading="loading"
        :per-page-options="[15, 25, 50, 100]"
        show-jump
        @update:page="onPageChange"
        @update:perPage="onPerPageChange"
      />
    </div>
  </div>
</template>