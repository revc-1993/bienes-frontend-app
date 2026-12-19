<script setup>
import { onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import api from '../api/axios'
import TablePagination from '../components/TablePagination.vue'

const router = useRouter()

const transactions = ref([])
const loading = ref(false)
const error = ref('')
const success = ref('')
const downloadingKey = ref('')

const pagination = ref({
  current_page: 1,
  last_page: 1,
  per_page: 25,
  total: 0,
  from: 0,
  to: 0,
})

// Filtros rápidos
const search = ref('')
const esbyeFilter = ref('')

const formatEmployee = (emp) => {
  if (!emp) return '-'
  const fullName = [emp.name, emp.lastname].filter(Boolean).join(' ').trim() || emp.full_name || ''
  return emp.ci ? `${fullName || 'Funcionario'} (${emp.ci})` : (fullName || '-')
}

const getTypeLabel = (tx) =>
  tx?.transaction_type?.name ||
  tx?.transactionType?.name ||
  tx?.transaction_type?.code ||
  tx?.transactionType?.code ||
  '-'

const isCambioCustodioTx = (tx) => {
  const typeName = String(getTypeLabel(tx)).toLowerCase()
  const docNum = String(tx?.document_number || '').toUpperCase()
  return (
    typeName.includes('cambio de custodio') ||
    docNum.startsWith('CC-') ||
    docNum.endsWith('-CC')
  )
}

const fetchTransactions = async (targetPage = pagination.value.current_page) => {
  loading.value = true
  error.value = ''
  try {
    const params = {
      page: targetPage,
      per_page: pagination.value.per_page,
    }
    if (search.value.trim()) params.document_number = search.value.trim()
    if (esbyeFilter.value !== '') params.registered_esbye = esbyeFilter.value

    const { data } = await api.get('/transactions', { params })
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
    error.value = e.response?.data?.message || 'No se pudieron cargar las transacciones.'
  } finally {
    loading.value = false
  }
}

const onFilterSubmit = () => fetchTransactions(1)

const onPageChange = (newPage) => fetchTransactions(newPage)

const onPerPageChange = (newPerPage) => {
  pagination.value.per_page = newPerPage
  fetchTransactions(1)
}

watch(esbyeFilter, () => {
  fetchTransactions(1)
})

const goToNewTransaction = (mode = 'ingreso') => {
  router.push({
    name: 'transactions.new',
    query: { mode },
  })
}

const downloadPdf = async (tx, type = null) => {
  error.value = ''
  const key = `${tx.id}-${type || 'default'}`
  downloadingKey.value = key

  try {
    const params = type ? { type } : {}
    const response = await api.get(`/transactions/${tx.id}/pdf`, {
      params,
      responseType: 'blob',
    })

    const url = window.URL.createObjectURL(new Blob([response.data], { type: 'application/pdf' }))
    const link = document.createElement('a')
    const base = tx.document_number || tx.id
    const suffix = type ? `-${type.toUpperCase()}` : ''
    link.href = url
    link.setAttribute('download', `acta-${base}${suffix}.pdf`)
    document.body.appendChild(link)
    link.click()
    link.remove()
    window.URL.revokeObjectURL(url)
  } catch (e) {
    error.value = e.response?.data?.message || 'No se pudo descargar el acta PDF.'
  } finally {
    downloadingKey.value = ''
  }
}

onMounted(() => fetchTransactions(1))
</script>

<template>
  <div class="space-y-4">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 class="text-lg font-bold text-slate-900">Transacciones de Activos</h1>
        <p class="text-xs text-slate-500">Historial de movimientos, custodios, motivos, actas PDF y regularización ESBYE</p>
      </div>
      <div class="flex flex-wrap gap-2">
        <input
          v-model="search"
          @keyup.enter="onFilterSubmit"
          type="text"
          placeholder="Buscar documento..."
          class="rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white"
        />
        <select
          v-model="esbyeFilter"
          class="rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white"
        >
          <option value="">ESBYE: Todos</option>
          <option value="1">Registrados</option>
          <option value="0">Pendientes</option>
        </select>
        <button
          type="button"
          @click="onFilterSubmit"
          class="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          Filtrar
        </button>
        <button
          type="button"
          @click="goToNewTransaction('ingreso')"
          class="rounded-lg bg-indigo-600 text-white px-4 py-2 text-xs font-semibold hover:bg-indigo-700"
        >
          + Nueva Transacción
        </button>
      </div>
    </div>

    <div v-if="success" class="p-3 rounded-lg bg-emerald-50 text-emerald-700 text-xs">{{ success }}</div>
    <div v-if="error" class="p-3 rounded-lg bg-red-50 text-red-700 text-xs">{{ error }}</div>

    <div class="bg-white rounded-lg border border-slate-200 overflow-hidden">
      <div class="overflow-x-auto">
        <table class="w-full text-xs text-left">
          <thead class="bg-slate-50 text-slate-600 border-b uppercase text-[10px]">
            <tr>
              <th class="p-3">Documento</th>
              <th class="p-3">Tipo</th>
              <th class="p-3">Fecha</th>
              <th class="p-3">Custodio anterior</th>
              <th class="p-3">Custodio actual</th>
              <th class="p-3">Motivo (reason)</th>
              <th class="p-3">Notas (notes)</th>
              <th class="p-3">ESBYE</th>
              <th class="p-3 text-right">Acciones</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="loading">
              <td colspan="9" class="p-6 text-center text-slate-400">Cargando transacciones...</td>
            </tr>
            <tr v-else-if="!transactions.length">
              <td colspan="9" class="p-6 text-center text-slate-400">Sin transacciones registradas.</td>
            </tr>
            <tr v-for="tx in transactions" :key="tx.id" class="border-b border-slate-100 hover:bg-slate-50">
              <td class="p-3 font-mono font-medium text-slate-900 whitespace-nowrap">
                {{ tx.document_number }}
              </td>
              <td class="p-3 whitespace-nowrap">
                {{ getTypeLabel(tx) }}
              </td>
              <td class="p-3 whitespace-nowrap">
                {{ tx.transaction_date?.slice(0, 10) || '-' }}
              </td>
              <td class="p-3 text-slate-700">
                {{ formatEmployee(tx.origin_employee || tx.originEmployee) }}
              </td>
              <td class="p-3 text-slate-700">
                {{ formatEmployee(tx.destination_employee || tx.destinationEmployee) }}
              </td>
              <td class="p-3 text-slate-700">
                {{ tx.reason || '-' }}
              </td>
              <td class="p-3 text-slate-500 max-w-xs truncate" :title="tx.notes">
                {{ tx.notes || '-' }}
              </td>
              <td class="p-3 whitespace-nowrap">
                <span
                  class="px-2 py-0.5 rounded text-[10px] font-semibold"
                  :class="tx.registered_esbye ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'"
                >
                  {{ tx.registered_esbye ? 'Registrado' : 'Pendiente' }}
                </span>
              </td>
              <td class="p-3 text-right whitespace-nowrap">
                <div class="inline-flex items-center justify-end gap-1.5">
                  <template v-if="isCambioCustodioTx(tx)">
                    <button
                      type="button"
                      :disabled="downloadingKey === `${tx.id}-descargo`"
                      @click="downloadPdf(tx, 'descargo')"
                      class="rounded-md border border-amber-300 bg-amber-50 px-2.5 py-1 text-[11px] font-medium text-amber-900 transition hover:bg-amber-100 disabled:opacity-50"
                    >
                      {{ downloadingKey === `${tx.id}-descargo` ? '...' : 'PDF Desc.' }}
                    </button>
                    <button
                      type="button"
                      :disabled="downloadingKey === `${tx.id}-encargo`"
                      @click="downloadPdf(tx, 'encargo')"
                      class="rounded-md border border-indigo-300 bg-indigo-50 px-2.5 py-1 text-[11px] font-medium text-indigo-800 transition hover:bg-indigo-100 disabled:opacity-50"
                    >
                      {{ downloadingKey === `${tx.id}-encargo` ? '...' : 'PDF Enc.' }}
                    </button>
                  </template>
                  <button
                    v-else
                    type="button"
                    :disabled="downloadingKey === `${tx.id}-default`"
                    @click="downloadPdf(tx)"
                    class="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
                  >
                    {{ downloadingKey === `${tx.id}-default` ? '...' : 'PDF' }}
                  </button>
                </div>
              </td>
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