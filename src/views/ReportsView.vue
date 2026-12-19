<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import api from '../api/axios'
import TablePagination from '../components/TablePagination.vue'

const REPORT_TABS = [
  { key: 'assets', label: 'Inventario de Activos' },
  { key: 'transactions', label: 'Transacciones y Actas' },
  { key: 'esbye_pending', label: 'Pendientes ESBYE' },
]

const activeTab = ref('assets')
const rows = ref([])
const loading = ref(false)
const exporting = ref('')
const error = ref('')
const downloadingPdfId = ref(null)

const filters = ref({
  search: '',
  dateFrom: '',
  dateTo: '',
  esbye: '',
  activeOnly: '',
})

const pagination = ref({
  current_page: 1,
  last_page: 1,
  per_page: 25,
  total: 0,
  from: 0,
  to: 0,
})

const formatMoney = (val) => {
  const num = Number(val)
  if (val === null || val === undefined || val === '' || Number.isNaN(num)) return '-'
  return new Intl.NumberFormat('es-EC', { style: 'currency', currency: 'USD' }).format(num)
}

const formatEmployee = (emp) => {
  if (!emp) return 'Sin asignar'
  const fullName = [emp.name, emp.lastname].filter(Boolean).join(' ').trim() || emp.full_name || ''
  return emp.ci ? `${fullName || 'Funcionario'} (${emp.ci})` : (fullName || 'Sin asignar')
}

const formatHierarchy = (item) => {
  const dept = item?.current_department || item?.department || item?.current_employee?.department
  const area = dept?.area
  const eod = area?.eod || item?.eod
  const parts = [
    eod?.code ? `EOD ${eod.code}` : eod?.name,
    area?.name,
    dept?.name,
  ].filter(Boolean)
  return parts.length ? parts.join(' / ') : '-'
}

const getTxType = (tx) =>
  tx?.transaction_type?.name ||
  tx?.transactionType?.name ||
  tx?.transaction_type?.code ||
  '-'

const isRegisteredEsbye = (item) =>
  Boolean(item?.registered_esbye ?? item?.esbye_registered ?? false)

const buildQueryParams = (page = 1, perPage = pagination.value.per_page) => {
  const params = { page, per_page: perPage }
  const q = filters.value.search.trim()

  if (activeTab.value === 'assets') {
    if (q) params.search = q
    if (filters.value.esbye !== '') params.registered_esbye = filters.value.esbye
    if (filters.value.activeOnly !== '') params.only_active = filters.value.activeOnly
  } else if (activeTab.value === 'transactions') {
    if (q) params.document_number = q
    if (filters.value.esbye !== '') params.registered_esbye = filters.value.esbye
    if (filters.value.dateFrom) params.date_from = filters.value.dateFrom
    if (filters.value.dateTo) params.date_to = filters.value.dateTo
  } else {
    params.registered_esbye = 0
    if (q) params.document_number = q
    if (filters.value.dateFrom) params.date_from = filters.value.dateFrom
    if (filters.value.dateTo) params.date_to = filters.value.dateTo
  }

  return params
}

const applyClientDateFilter = (list) => {
  if (activeTab.value === 'assets') return list
  const from = filters.value.dateFrom
  const to = filters.value.dateTo
  if (!from && !to) return list

  return list.filter((tx) => {
    const d = String(tx?.transaction_date || tx?.created_at || '').slice(0, 10)
    if (!d) return false
    if (from && d < from) return false
    if (to && d > to) return false
    return true
  })
}

const fetchReport = async (targetPage = pagination.value.current_page) => {
  loading.value = true
  error.value = ''
  try {
    const endpoint = activeTab.value === 'assets' ? '/products' : '/transactions'
    const params = buildQueryParams(targetPage, pagination.value.per_page)
    const { data } = await api.get(endpoint, { params })

    const rawList = Array.isArray(data?.data) ? data.data : []
    const list = applyClientDateFilter(rawList)
    const meta = data?.meta || data

    rows.value = list
    pagination.value = {
      current_page: Number(meta?.current_page ?? targetPage) || 1,
      last_page: Number(meta?.last_page ?? 1) || 1,
      per_page: Number(meta?.per_page ?? pagination.value.per_page) || 25,
      total: Number(meta?.total ?? list.length) || 0,
      from: Number(meta?.from ?? (list.length ? 1 : 0)) || 0,
      to: Number(meta?.to ?? list.length) || 0,
    }
  } catch (e) {
    error.value = e.response?.data?.message || 'No se pudo generar el reporte.'
  } finally {
    loading.value = false
  }
}

const fetchAllForExport = async () => {
  const endpoint = activeTab.value === 'assets' ? '/products' : '/transactions'
  const all = []
  let page = 1
  let lastPage = 1

  do {
    const params = buildQueryParams(page, 100)
    const { data } = await api.get(endpoint, { params })
    const batch = Array.isArray(data?.data) ? data.data : []
    all.push(...batch)
    const meta = data?.meta || data
    lastPage = Number(meta?.last_page ?? 1) || 1
    page += 1
  } while (page <= lastPage && page <= 50)

  return applyClientDateFilter(all)
}

const summary = computed(() => {
  const count = rows.value.length
  if (activeTab.value === 'assets') {
    const valueSum = rows.value.reduce(
      (acc, item) => acc + (Number(item?.price_in ?? item?.book_value ?? item?.value) || 0),
      0
    )
    const pending = rows.value.filter((item) => !isRegisteredEsbye(item)).length
    return [
      { label: 'Registros en página', value: String(count) },
      { label: 'Total filtrado', value: String(pagination.value.total) },
      { label: 'ESBYE pendientes (pág.)', value: String(pending) },
      { label: 'Valor en página', value: formatMoney(valueSum) },
    ]
  }

  const registered = rows.value.filter((tx) => isRegisteredEsbye(tx)).length
  const pending = count - registered
  return [
    { label: 'Registros en página', value: String(count) },
    { label: 'Total filtrado', value: String(pagination.value.total) },
    { label: 'ESBYE registrados', value: String(registered) },
    { label: 'ESBYE pendientes', value: String(pending) },
  ]
})

const mapRowsForExport = (list) => {
  if (activeTab.value === 'assets') {
    return list.map((item) => ({
      'Código ESBYE': item.esbye_code || item.code_esbye || '',
      Categoría: item.category?.name || item.category_name || '',
      Descripción: item.description || item.name || '',
      Serie: item.serial_number || item.serial || '',
      Marca: item.brand || '',
      Modelo: item.model || '',
      Custodio: formatEmployee(item.current_employee || item.employee || item.custodian),
      Jerarquía: formatHierarchy(item),
      'Valor contable': Number(item.price_in ?? item.book_value ?? item.value) || 0,
      ESBYE: isRegisteredEsbye(item) ? 'Registrado' : 'Pendiente',
    }))
  }

  return list.map((tx) => ({
    Documento: tx.document_number || '',
    Tipo: getTxType(tx),
    Fecha: String(tx.transaction_date || '').slice(0, 10),
    'Custodio origen': formatEmployee(tx.origin_employee || tx.originEmployee),
    'Custodio destino': formatEmployee(tx.destination_employee || tx.destinationEmployee),
    Motivo: tx.reason || '',
    Notas: tx.notes || '',
    ESBYE: isRegisteredEsbye(tx) ? 'Registrado' : 'Pendiente',
  }))
}

const escapeXml = (v) =>
  String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')

const exportExcel = async () => {
  exporting.value = 'excel'
  error.value = ''
  try {
    const allRows = await fetchAllForExport()
    const mapped = mapRowsForExport(allRows)
    const headers = mapped.length ? Object.keys(mapped[0]) : ['Sin datos']

    const headerXml = headers.map((h) => `<Cell><Data ss:Type="String">${escapeXml(h)}</Data></Cell>`).join('')
    const rowsXml = mapped
      .map((row) => {
        const cells = headers
          .map((h) => {
            const val = row[h]
            const isNum = typeof val === 'number' && Number.isFinite(val)
            const type = isNum ? 'Number' : 'String'
            return `<Cell><Data ss:Type="${type}">${escapeXml(val)}</Data></Cell>`
          })
          .join('')
        return `<Row>${cells}</Row>`
      })
      .join('')

    const xml =
      `<?xml version="1.0" encoding="UTF-8"?>` +
      `<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">` +
      `<Worksheet ss:Name="Reporte"><Table><Row>${headerXml}</Row>${rowsXml}</Table></Worksheet></Workbook>`

    const blob = new Blob([xml], { type: 'application/vnd.ms-excel;charset=utf-8;' })
    const url = window.URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.setAttribute('download', `reporte-${activeTab.value}-${new Date().toISOString().slice(0, 10)}.xls`)
    document.body.appendChild(link)
    link.click()
    link.remove()
    window.URL.revokeObjectURL(url)
  } catch (e) {
    error.value = e.response?.data?.message || 'No se pudo exportar a Excel.'
  } finally {
    exporting.value = ''
  }
}

const exportPdfPrint = () => {
  window.print()
}

const downloadTxPdf = async (tx) => {
  downloadingPdfId.value = tx.id
  error.value = ''
  try {
    const response = await api.get(`/transactions/${tx.id}/pdf`, { responseType: 'blob' })
    const url = window.URL.createObjectURL(new Blob([response.data], { type: 'application/pdf' }))
    const link = document.createElement('a')
    link.href = url
    link.setAttribute('download', `acta-${tx.document_number || tx.id}.pdf`)
    document.body.appendChild(link)
    link.click()
    link.remove()
    window.URL.revokeObjectURL(url)
  } catch (e) {
    error.value = e.response?.data?.message || 'No se pudo descargar el PDF.'
  } finally {
    downloadingPdfId.value = null
  }
}

const clearFilters = () => {
  filters.value = {
    search: '',
    dateFrom: '',
    dateTo: '',
    esbye: '',
    activeOnly: '',
  }
  fetchReport(1)
}

const onPageChange = (newPage) => fetchReport(newPage)
const onPerPageChange = (newPerPage) => {
  pagination.value.per_page = newPerPage
  fetchReport(1)
}

watch(activeTab, () => {
  filters.value.esbye = ''
  filters.value.activeOnly = ''
  fetchReport(1)
})

onMounted(() => fetchReport(1))
</script>

<template>
  <div class="space-y-4">
    <!-- Encabezado y exportación -->
    <div class="flex flex-wrap items-center justify-between gap-3 print:hidden">
      <div>
        <h1 class="text-lg font-bold text-slate-900">Reportes y Exportación</h1>
        <p class="text-xs text-slate-500">Consultas filtrables de inventario, movimientos y regularización ESBYE</p>
      </div>
      <div class="flex flex-wrap gap-2">
        <button
          type="button"
          :disabled="loading || exporting === 'excel'"
          @click="exportExcel"
          class="rounded-lg bg-emerald-600 text-white px-3.5 py-2 text-xs font-semibold hover:bg-emerald-700 disabled:opacity-50"
        >
          {{ exporting === 'excel' ? 'Exportando...' : 'Exportar Excel' }}
        </button>
        <button
          type="button"
          :disabled="loading"
          @click="exportPdfPrint"
          class="rounded-lg bg-slate-900 text-white px-3.5 py-2 text-xs font-semibold hover:bg-slate-800 disabled:opacity-50"
        >
          Exportar PDF
        </button>
      </div>
    </div>

    <!-- Pestañas de reporte -->
    <div class="flex flex-wrap gap-2 border-b border-slate-200 pb-3 print:hidden">
      <button
        v-for="tab in REPORT_TABS"
        :key="tab.key"
        type="button"
        @click="activeTab = tab.key"
        class="px-3.5 py-1.5 rounded-lg text-xs font-semibold transition"
        :class="
          activeTab === tab.key
            ? 'bg-indigo-600 text-white'
            : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
        "
      >
        {{ tab.label }}
      </button>
    </div>

    <!-- Filtros -->
    <div class="bg-white rounded-lg border border-slate-200 p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 text-xs print:hidden">
      <input
        v-model="filters.search"
        type="text"
        @keyup.enter="fetchReport(1)"
        :placeholder="activeTab === 'assets' ? 'Código, serie, descripción...' : 'N° documento...'"
        class="rounded-lg border border-slate-300 px-3 py-2 lg:col-span-2"
      />
      <input
        v-if="activeTab !== 'assets'"
        v-model="filters.dateFrom"
        type="date"
        title="Fecha desde"
        class="rounded-lg border border-slate-300 px-3 py-2"
      />
      <input
        v-if="activeTab !== 'assets'"
        v-model="filters.dateTo"
        type="date"
        title="Fecha hasta"
        class="rounded-lg border border-slate-300 px-3 py-2"
      />
      <select
        v-if="activeTab !== 'esbye_pending'"
        v-model="filters.esbye"
        class="rounded-lg border border-slate-300 px-3 py-2 bg-white"
      >
        <option value="">ESBYE: Todos</option>
        <option value="1">Registrados</option>
        <option value="0">Pendientes</option>
      </select>
      <select
        v-if="activeTab === 'assets'"
        v-model="filters.activeOnly"
        class="rounded-lg border border-slate-300 px-3 py-2 bg-white"
      >
        <option value="">Estado: Todos</option>
        <option value="1">Solo activos</option>
      </select>
      <div class="flex gap-2">
        <button
          type="button"
          @click="fetchReport(1)"
          class="flex-1 rounded-lg bg-indigo-600 text-white px-3 py-2 font-semibold hover:bg-indigo-700"
        >
          Aplicar
        </button>
        <button
          type="button"
          @click="clearFilters"
          class="rounded-lg border border-slate-300 px-3 py-2 font-semibold text-slate-700 hover:bg-slate-50"
        >
          Limpiar
        </button>
      </div>
    </div>

    <!-- Resumen rápido -->
    <div class="grid grid-cols-2 lg:grid-cols-4 gap-3">
      <div
        v-for="card in summary"
        :key="card.label"
        class="bg-white rounded-lg border border-slate-200 px-4 py-3"
      >
        <div class="text-[10px] font-bold uppercase text-slate-500">{{ card.label }}</div>
        <div class="text-lg font-bold text-slate-900 mt-1">{{ card.value }}</div>
      </div>
    </div>

    <div v-if="error" class="p-3 rounded-lg bg-red-50 text-red-700 text-xs">{{ error }}</div>

    <!-- Tabla de resultados -->
    <div class="bg-white rounded-lg border border-slate-200 overflow-hidden">
      <div class="overflow-x-auto">
        <table v-if="activeTab === 'assets'" class="w-full text-xs text-left">
          <thead class="bg-slate-50 text-slate-600 border-b uppercase text-[10px]">
            <tr>
              <th class="p-3">ESBYE</th>
              <th class="p-3">Bien / Serie</th>
              <th class="p-3">Custodio</th>
              <th class="p-3">Jerarquía</th>
              <th class="p-3 text-right">Valor</th>
              <th class="p-3">Estado ESBYE</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="loading">
              <td colspan="6" class="p-6 text-center text-slate-400">Generando reporte...</td>
            </tr>
            <tr v-else-if="!rows.length">
              <td colspan="6" class="p-6 text-center text-slate-400">Sin registros para los filtros seleccionados.</td>
            </tr>
            <tr v-for="item in rows" :key="item.id" class="border-b border-slate-100 hover:bg-slate-50">
              <td class="p-3 font-mono text-slate-900">{{ item.esbye_code || item.code_esbye || '-' }}</td>
              <td class="p-3">
                <div class="font-semibold text-slate-900">{{ item.description || item.name || '-' }}</div>
                <div class="text-[11px] text-slate-500">{{ item.serial_number || item.serial || '-' }}</div>
              </td>
              <td class="p-3 text-slate-700">{{ formatEmployee(item.current_employee || item.employee || item.custodian) }}</td>
              <td class="p-3 text-slate-600">{{ formatHierarchy(item) }}</td>
              <td class="p-3 text-right font-medium">{{ formatMoney(item.price_in ?? item.book_value ?? item.value) }}</td>
              <td class="p-3">
                <span
                  class="px-2 py-0.5 rounded text-[10px] font-semibold"
                  :class="isRegisteredEsbye(item) ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'"
                >
                  {{ isRegisteredEsbye(item) ? 'Registrado' : 'Pendiente' }}
                </span>
              </td>
            </tr>
          </tbody>
        </table>

        <table v-else class="w-full text-xs text-left">
          <thead class="bg-slate-50 text-slate-600 border-b uppercase text-[10px]">
            <tr>
              <th class="p-3">Documento</th>
              <th class="p-3">Tipo</th>
              <th class="p-3">Fecha</th>
              <th class="p-3">Origen → Destino</th>
              <th class="p-3">Motivo</th>
              <th class="p-3">ESBYE</th>
              <th class="p-3 text-right print:hidden">Acta</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="loading">
              <td colspan="7" class="p-6 text-center text-slate-400">Generando reporte...</td>
            </tr>
            <tr v-else-if="!rows.length">
              <td colspan="7" class="p-6 text-center text-slate-400">Sin registros para los filtros seleccionados.</td>
            </tr>
            <tr v-for="tx in rows" :key="tx.id" class="border-b border-slate-100 hover:bg-slate-50">
              <td class="p-3 font-mono font-medium text-slate-900">{{ tx.document_number }}</td>
              <td class="p-3">{{ getTxType(tx) }}</td>
              <td class="p-3 whitespace-nowrap">{{ String(tx.transaction_date || '').slice(0, 10) || '-' }}</td>
              <td class="p-3 text-slate-700">
                {{ formatEmployee(tx.origin_employee || tx.originEmployee) }} → {{ formatEmployee(tx.destination_employee || tx.destinationEmployee) }}
              </td>
              <td class="p-3 text-slate-600">{{ tx.reason || '-' }}</td>
              <td class="p-3">
                <span
                  class="px-2 py-0.5 rounded text-[10px] font-semibold"
                  :class="isRegisteredEsbye(tx) ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'"
                >
                  {{ isRegisteredEsbye(tx) ? 'Registrado' : 'Pendiente' }}
                </span>
              </td>
              <td class="p-3 text-right print:hidden">
                <button
                  type="button"
                  :disabled="downloadingPdfId === tx.id"
                  @click="downloadTxPdf(tx)"
                  class="rounded border border-slate-300 px-2.5 py-1 text-[11px] hover:bg-slate-100 disabled:opacity-50"
                >
                  {{ downloadingPdfId === tx.id ? '...' : 'PDF' }}
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <div class="print:hidden">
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
  </div>
</template>