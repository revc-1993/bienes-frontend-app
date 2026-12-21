<script setup>
import { computed } from 'vue'
import { formatEmployee } from '../../composables/useTransactionCatalogs'

const props = defineProps({
  mode: { type: String, required: true },
  employees: { type: Array, required: true },
  employeeById: { type: Object, required: true },
  lockedCustodianId: { type: String, default: '' },
  originEmployeeId: { type: [String, Number], default: '' },
  destinationEmployeeId: { type: [String, Number], default: '' },
})

const emit = defineEmits([
  'update:originEmployeeId',
  'update:destinationEmployeeId',
])

const showOriginField = computed(() =>
  ['ingreso', 'ajuste', 'cambio_custodio'].includes(props.mode)
)
const showDestinationField = computed(() =>
  ['ingreso', 'ajuste', 'encargo', 'cambio_custodio'].includes(props.mode)
)
const showCustodianFields = computed(
  () => showOriginField.value || showDestinationField.value
)
const showEntregaRecibeSummary = computed(() =>
  ['ingreso', 'ajuste'].includes(props.mode)
)

const originEmployee = computed(
  () => props.employeeById.get(String(props.originEmployeeId)) || null
)
const destinationEmployee = computed(
  () => props.employeeById.get(String(props.destinationEmployeeId)) || null
)

const sameOriginAndDestination = computed(
  () =>
    Boolean(props.originEmployeeId) &&
    String(props.originEmployeeId) === String(props.destinationEmployeeId)
)

const formatEmployeeOrg = (emp) => {
  if (!emp) return 'Sin asignar'
  const dept = emp.department
  const area = dept?.area
  const eod = area?.eod
  const parts = [
    eod?.code ? `${eod.code} - ${eod.name || ''}`.trim() : eod?.name,
    area?.name,
    dept?.name,
  ].filter(Boolean)
  return parts.length ? parts.join(' / ') : 'Sin unidad asignada'
}

const formatEmployeeLocation = (emp) =>
  emp?.department?.location || emp?.location || 'Sin ubicación registrada'

const buildEmployeeCard = (slot, title, emp) => ({
  slot,
  title,
  name: formatEmployee(emp),
  role: emp?.job_title || emp?.position || 'No especificado',
  org: formatEmployeeOrg(emp),
  location: formatEmployeeLocation(emp),
})

const employeeSummaryCards = computed(() => {
  if (showEntregaRecibeSummary.value) {
    const cards = []
    if (originEmployee.value) {
      cards.push(
        buildEmployeeCard(
          'origin',
          'Datos del funcionario que entrega (Origen)',
          originEmployee.value
        )
      )
    }
    if (destinationEmployee.value) {
      cards.push(
        buildEmployeeCard(
          'destination',
          'Datos del funcionario que recibe (Destino)',
          destinationEmployee.value
        )
      )
    }
    return cards
  }

  if (props.mode === 'encargo' && destinationEmployee.value) {
    return [
      buildEmployeeCard(
        'encargo',
        'Datos del custodio destino (Encargo)',
        destinationEmployee.value
      ),
    ]
  }

  return []
})
</script>

<template>
  <div v-if="showCustodianFields" class="space-y-3 text-xs">
    <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
      <div v-if="showOriginField">
        <label class="block font-semibold text-slate-700 mb-1">
          {{
            mode === 'cambio_custodio'
              ? 'Custodio origen (detectado)'
              : 'Custodio origen / entrega'
          }}
        </label>
        <select
          :value="originEmployeeId"
          :disabled="mode === 'cambio_custodio' && Boolean(lockedCustodianId)"
          @change="emit('update:originEmployeeId', $event.target.value)"
          class="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white disabled:bg-slate-100"
        >
          <option value="">— Seleccionar funcionario —</option>
          <option
            v-for="emp in employees"
            :key="`orig-${emp.id}`"
            :value="emp.id"
          >
            {{ formatEmployee(emp) }}
          </option>
        </select>
      </div>

      <div v-if="showDestinationField">
        <label class="block font-semibold text-slate-700 mb-1">
          {{
            mode === 'encargo'
              ? 'Custodio destino (asignación)'
              : 'Custodio destino / recibe'
          }}
        </label>
        <select
          :value="destinationEmployeeId"
          @change="emit('update:destinationEmployeeId', $event.target.value)"
          class="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white"
        >
          <option value="">— Seleccionar funcionario —</option>
          <option
            v-for="emp in employees"
            :key="`dest-${emp.id}`"
            :value="emp.id"
          >
            {{ formatEmployee(emp) }}
          </option>
        </select>
      </div>
    </div>

    <div v-if="employeeSummaryCards.length" class="space-y-2.5">
      <div
        v-if="showEntregaRecibeSummary && sameOriginAndDestination"
        class="flex justify-end"
      >
        <span
          class="rounded-md bg-amber-100 px-2.5 py-1 text-[11px] font-medium text-amber-800"
        >
          El funcionario que entrega y recibe es el mismo
        </span>
      </div>

      <div
        class="grid grid-cols-1 gap-3"
        :class="showEntregaRecibeSummary ? 'md:grid-cols-2' : ''"
      >
        <div
          v-for="card in employeeSummaryCards"
          :key="card.title"
          class="rounded-xl border border-indigo-200 bg-indigo-50/50 p-3.5 space-y-1"
          :class="card.slot === 'destination' ? 'md:col-start-2' : ''"
        >
          <div
            class="text-[11px] font-semibold uppercase tracking-wide text-indigo-700"
          >
            {{ card.title }}
          </div>
          <div class="font-semibold text-slate-900">{{ card.name }}</div>
          <div class="text-slate-600">Cargo: {{ card.role }}</div>
          <div class="text-slate-600">Unidad: {{ card.org }}</div>
          <div class="text-slate-500">Ubicación: {{ card.location }}</div>
        </div>
      </div>
    </div>

    <div
      v-if="mode === 'cambio_custodio'"
      class="rounded-xl border border-slate-200 bg-slate-50 p-3 text-[11px] text-slate-600"
    >
      Se generarán las actas de
      <strong class="text-slate-800">descargo</strong> (custodio actual) y
      <strong class="text-slate-800">encargo</strong> (nuevo custodio) para los
      bienes seleccionados.
    </div>
  </div>
</template>