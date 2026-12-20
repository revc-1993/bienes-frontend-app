<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import api from '../api/axios'
import TablePagination from '../components/TablePagination.vue'

const users = ref([])
const employees = ref([])
const search = ref('')
const statusFilter = ref('')
const loading = ref(false)
const error = ref('')
const success = ref('')
const activationUrlPreview = ref('')
const resendingId = ref(null)

const pagination = ref({
  current_page: 1,
  last_page: 1,
  per_page: 25,
  total: 0,
  from: 0,
  to: 0,
})

// Modal crear usuario: vinculado a empleado, sin contraseña conocida por el admin
const showCreateModal = ref(false)
const creating = ref(false)
const newUser = ref({
  employee_id: '',
  email: '',
  role: 'operador',
})

const statusOptions = [
  { value: 'pending', label: 'Pendiente' },
  { value: 'active', label: 'Activo' },
  { value: 'suspended', label: 'Suspendido' },
]

const roleOptions = [
  { value: 'operador', label: 'Operador' },
  { value: 'admin', label: 'Administrador' },
]

const selectedEmployee = computed(() =>
  employees.value.find((e) => Number(e.id) === Number(newUser.value.employee_id)) || null
)

const availableEmployees = computed(() => {
  const assignedIds = new Set(
    users.value
      .map((u) => Number(u.employee_id ?? u.employee?.id))
      .filter(Boolean)
  )
  return employees.value.filter((emp) => !assignedIds.has(Number(emp.id)))
})

const statusLabel = (status) =>
  statusOptions.find((s) => s.value === status)?.label || status

const fetchUsers = async (targetPage = pagination.value.current_page) => {
  loading.value = true
  error.value = ''
  try {
    const params = {
      page: targetPage,
      per_page: pagination.value.per_page,
    }
    if (search.value.trim()) params.search = search.value.trim()
    if (statusFilter.value) params.account_status = statusFilter.value

    const { data } = await api.get('/users', { params })
    const list = Array.isArray(data?.data) ? data.data : []
    const meta = data?.meta || data

    users.value = list
    pagination.value = {
      current_page: Number(meta?.current_page ?? targetPage) || 1,
      last_page: Number(meta?.last_page ?? 1) || 1,
      per_page: Number(meta?.per_page ?? pagination.value.per_page) || 25,
      total: Number(meta?.total ?? list.length) || 0,
      from: Number(meta?.from ?? (list.length ? 1 : 0)) || 0,
      to: Number(meta?.to ?? list.length) || 0,
    }
  } catch (e) {
    error.value = e.response?.data?.message || 'No se pudieron cargar los usuarios.'
  } finally {
    loading.value = false
  }
}

const onFilterSubmit = () => fetchUsers(1)

const onPageChange = (newPage) => fetchUsers(newPage)

const onPerPageChange = (newPerPage) => {
  pagination.value.per_page = newPerPage
  fetchUsers(1)
}

watch(statusFilter, () => {
  fetchUsers(1)
})

const fetchEmployees = async () => {
  try {
    const { data } = await api.get('/catalogs/employees', { params: { per_page: 200 } })
    employees.value = data.data || data || []
  } catch {
    employees.value = []
  }
}

const openCreateModal = () => {
  error.value = ''
  newUser.value = {
    employee_id: '',
    email: '',
    role: 'operador',
  }
  showCreateModal.value = true
}

const saveUser = async (user) => {
  error.value = ''
  success.value = ''
  activationUrlPreview.value = ''
  try {
    await api.patch(`/users/${user.id}/approve`, {
      role: user.role,
      account_status: user.account_status,
    })
    const displayName = user.employee?.full_name || user.name || user.email
    success.value = `Usuario ${displayName} actualizado (${statusLabel(user.account_status)}).`
    await fetchUsers(pagination.value.current_page)
  } catch (e) {
    const errs = e.response?.data?.errors
    const firstErr = errs ? Object.values(errs)[0]?.[0] : null
    error.value = firstErr || e.response?.data?.message || 'No se pudo actualizar el usuario.'
  }
}

const resendActivation = async (user) => {
  error.value = ''
  success.value = ''
  activationUrlPreview.value = ''
  resendingId.value = user.id
  try {
    const { data } = await api.post(`/users/${user.id}/resend-activation`)
    success.value = data.message || `Enlace de activación reenviado a ${user.email}.`
    activationUrlPreview.value = data.activation_url || ''
  } catch (e) {
    error.value = e.response?.data?.message || 'No se pudo reenviar la activación.'
  } finally {
    resendingId.value = null
  }
}

const createUser = async () => {
  error.value = ''
  success.value = ''
  activationUrlPreview.value = ''

  if (!newUser.value.employee_id) {
    error.value = 'Debes seleccionar un funcionario para vincular la cuenta.'
    return
  }

  creating.value = true
  try {
    const payload = {
      employee_id: Number(newUser.value.employee_id),
      email: newUser.value.email.trim(),
      role: newUser.value.role,
    }
    const { data } = await api.post('/users', payload)
    success.value =
      data.message ||
      'Usuario creado en pendiente. Se envió el enlace para que defina su contraseña.'
    activationUrlPreview.value = data.activation_url || ''
    showCreateModal.value = false
    newUser.value = {
      employee_id: '',
      email: '',
      role: 'operador',
    }
    await fetchUsers(1)
  } catch (e) {
    const errs = e.response?.data?.errors
    const firstErr = errs ? Object.values(errs)[0]?.[0] : null
    error.value = firstErr || e.response?.data?.message || 'No se pudo crear el usuario.'
  } finally {
    creating.value = false
  }
}

onMounted(async () => {
  await Promise.all([fetchUsers(1), fetchEmployees()])
})
</script>

<template>
  <div class="space-y-4">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 class="text-lg font-bold text-slate-900">Gestión de Usuarios</h1>
        <p class="text-xs text-slate-500">
          Vinculación a funcionario, activación por correo y asignación de roles
        </p>
      </div>
      <div class="flex flex-wrap gap-2">
        <input
          v-model="search"
          type="text"
          @keyup.enter="onFilterSubmit"
          placeholder="Nombre, CI o correo..."
          class="rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white"
        />
        <select v-model="statusFilter" class="rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white">
          <option value="">Todos los estados</option>
          <option v-for="opt in statusOptions" :key="opt.value" :value="opt.value">
            {{ opt.label }}
          </option>
        </select>
        <button
          type="button"
          @click="onFilterSubmit"
          class="rounded-lg bg-indigo-600 text-white px-4 py-2 text-xs font-semibold hover:bg-indigo-700"
        >
          Buscar
        </button>
        <button
          type="button"
          @click="openCreateModal"
          class="rounded-lg bg-emerald-600 text-white px-4 py-2 text-xs font-semibold hover:bg-emerald-700"
        >
          + Nuevo Usuario
        </button>
      </div>
    </div>

    <div v-if="success" class="p-3 rounded-lg bg-emerald-50 text-emerald-700 text-xs">{{ success }}</div>
    <div
      v-if="activationUrlPreview"
      class="p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-xs flex flex-wrap items-center justify-between gap-2"
    >
      <span class="font-medium">Enlace temporal de activación:</span>
      <code class="font-mono break-all">{{ activationUrlPreview }}</code>
    </div>
    <div v-if="error" class="p-3 rounded-lg bg-red-50 text-red-700 text-xs">{{ error }}</div>

    <div class="bg-white rounded-lg border border-slate-200 overflow-hidden">
      <div class="overflow-x-auto">
        <table class="w-full text-xs text-left">
          <thead class="bg-slate-50 text-slate-600 border-b uppercase text-[10px]">
            <tr>
              <th class="p-3">Usuario</th>
              <th class="p-3">CI / Correo</th>
              <th class="p-3">EOD / Depto</th>
              <th class="p-3">Rol</th>
              <th class="p-3">Estado</th>
              <th class="p-3 text-right">Acción</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="loading">
              <td colspan="6" class="p-6 text-center text-slate-400">Cargando usuarios...</td>
            </tr>
            <tr v-else-if="!users.length">
              <td colspan="6" class="p-6 text-center text-slate-400">Sin usuarios registrados.</td>
            </tr>
            <tr v-for="u in users" :key="u.id" class="border-b border-slate-100 hover:bg-slate-50">
              <td class="p-3 font-semibold text-slate-900">
                {{ u.employee?.full_name || u.name || u.username || u.email }}
              </td>
              <td class="p-3 text-slate-600">{{ u.employee?.ci || u.ci || '-' }} · {{ u.email }}</td>
              <td class="p-3 text-slate-500">
                {{ u.employee?.department?.area?.eod?.name || '-' }} / {{ u.employee?.department?.name || '-' }}
              </td>
              <td class="p-3">
                <select v-model="u.role" :disabled="u.role === 'root'" class="rounded border border-slate-300 px-2 py-1">
                  <option v-for="r in roleOptions" :key="r.value" :value="r.value">
                    {{ r.label }}
                  </option>
                  <option v-if="u.role === 'root'" value="root">Root</option>
                </select>
              </td>
              <td class="p-3">
                <select v-model="u.account_status" :disabled="u.role === 'root'" class="rounded border border-slate-300 px-2 py-1">
                  <option v-for="s in statusOptions" :key="s.value" :value="s.value">
                    {{ s.label }}
                  </option>
                </select>
              </td>
              <td class="p-3 text-right whitespace-nowrap">
                <button
                  type="button"
                  :disabled="u.role === 'root' || resendingId === u.id"
                  @click="resendActivation(u)"
                  class="mr-1.5 rounded border border-slate-300 text-slate-700 px-2.5 py-1 text-[11px] font-semibold hover:bg-slate-50 disabled:opacity-40"
                >
                  {{ resendingId === u.id ? 'Enviando...' : 'Reenviar enlace' }}
                </button>
                <button
                  type="button"
                  :disabled="u.role === 'root'"
                  @click="saveUser(u)"
                  class="rounded bg-emerald-600 text-white px-3 py-1 text-[11px] font-semibold hover:bg-emerald-700 disabled:opacity-40"
                >
                  Guardar
                </button>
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

    <!-- Modal Crear Usuario -->
    <div v-if="showCreateModal" class="fixed inset-0 bg-slate-900/50 flex items-center justify-center p-4 z-50">
      <form @submit.prevent="createUser" class="bg-white rounded-xl border border-slate-200 max-w-md w-full p-6 space-y-3 text-xs">
        <div class="flex items-center justify-between">
          <h2 class="text-sm font-bold text-slate-900">Vincular usuario a funcionario</h2>
          <button type="button" @click="showCreateModal = false" class="text-slate-400 hover:text-slate-700">✕</button>
        </div>

        <div>
          <label class="block font-semibold text-slate-700 mb-1">Funcionario</label>
          <select v-model="newUser.employee_id" required class="w-full rounded border border-slate-300 px-3 py-2 bg-white">
            <option value="">-- Seleccionar funcionario --</option>
            <option v-for="emp in availableEmployees" :key="emp.id" :value="emp.id">
              {{ emp.full_name || `${emp.name} ${emp.lastname}` }} ({{ emp.ci }})
            </option>
          </select>
        </div>

        <div
          v-if="selectedEmployee"
          class="rounded-lg bg-slate-50 border border-slate-200 p-3 space-y-1 text-[11px] text-slate-600"
        >
          <div><strong class="text-slate-800">CI:</strong> {{ selectedEmployee.ci }}</div>
          <div><strong class="text-slate-800">Cargo:</strong> {{ selectedEmployee.job_title || 'Sin cargo' }}</div>
          <div>
            <strong class="text-slate-800">Ubicación:</strong>
            {{ selectedEmployee.department?.area?.eod?.name || '-' }} / {{ selectedEmployee.department?.name || '-' }}
          </div>
        </div>

        <div>
          <label class="block font-semibold text-slate-700 mb-1">Correo institucional</label>
          <input
            v-model="newUser.email"
            type="email"
            required
            placeholder="funcionario@msp.gob.ec"
            class="w-full rounded border border-slate-300 px-3 py-2"
          />
        </div>

        <div>
          <label class="block font-semibold text-slate-700 mb-1">Rol</label>
          <select v-model="newUser.role" class="w-full rounded border border-slate-300 px-3 py-2 bg-white">
            <option v-for="r in roleOptions" :key="r.value" :value="r.value">{{ r.label }}</option>
          </select>
        </div>

        <p class="text-[11px] text-slate-500">
          Nombres, apellidos y cédula se toman del funcionario vinculado. El usuario definirá su propia contraseña desde el enlace de activación.
        </p>

        <div class="flex justify-end gap-2 pt-2">
          <button type="button" @click="showCreateModal = false" class="px-3 py-2 rounded border border-slate-300">
            Cancelar
          </button>
          <button type="submit" :disabled="creating" class="px-4 py-2 rounded bg-indigo-600 text-white font-semibold disabled:opacity-60">
            {{ creating ? 'Enviando...' : 'Crear y enviar enlace' }}
          </button>
        </div>
      </form>
    </div>
  </div>
</template>