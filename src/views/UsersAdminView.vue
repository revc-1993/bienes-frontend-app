<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import api from '../api/axios'
import TablePagination from '../components/TablePagination.vue'
import {
  Archive,
  Check,
  Mail,
  Send,
  ShieldCheck,
  UserPlus,
} from 'lucide-vue-next'

const users = ref([])
const employees = ref([])
const search = ref('')
const statusFilter = ref('')
const showArchived = ref(false)
const loading = ref(false)
const error = ref('')
const success = ref('')
const activationUrlPreview = ref('')
const resendingId = ref(null)
const archivingId = ref(null)

const pagination = ref({
  current_page: 1,
  last_page: 1,
  per_page: 25,
  total: 0,
  from: 0,
  to: 0,
})

// Modal crear usuario
const showCreateModal = ref(false)
const creating = ref(false)
const newUser = ref({
  employee_id: '',
  email: '',
  role: 'operador',
})

// Modal editar correo
const showEmailModal = ref(false)
const updatingEmail = ref(false)
const emailTarget = ref(null)
const emailForm = ref('')

// Modal archivar para reemplazo
const showArchiveModal = ref(false)
const archiveTarget = ref(null)

const statusOptions = [
  { value: 'pending', label: 'Pendiente' },
  { value: 'active', label: 'Activo' },
  { value: 'suspended', label: 'Suspendido' },
]

const roleOptions = [
  { value: 'operador', label: 'Operador' },
  { value: 'admin', label: 'Administrador' },
]

const isArchived = (user) => Boolean(user?.archived_at)

const selectedEmployee = computed(() =>
  employees.value.find((e) => Number(e.id) === Number(newUser.value.employee_id)) || null
)

const availableEmployees = computed(() => {
  const activeAssignedIds = new Set(
    users.value
      .filter((u) => !isArchived(u))
      .map((u) => Number(u.employee_id ?? u.employee?.id))
      .filter(Boolean)
  )
  return employees.value.filter((emp) => !activeAssignedIds.has(Number(emp.id)))
})

const archivedEmployeeWarning = computed(() => {
  if (!newUser.value.employee_id) return false
  return users.value.some(
    (u) => isArchived(u) && Number(u.employee_id ?? u.employee?.id) === Number(newUser.value.employee_id)
  )
})

const statusLabel = (user) => {
  if (isArchived(user)) return 'Archivado'
  return statusOptions.find((s) => s.value === user.account_status)?.label || user.account_status
}

const extractErrorMessage = (e, fallback) => {
  const errs = e.response?.data?.errors
  const firstErr = errs ? Object.values(errs)[0]?.[0] : null
  return firstErr || e.response?.data?.message || fallback
}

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
    if (showArchived.value) params.include_archived = 1

    const { data } = await api.get('/users', { params })
    const list = Array.isArray(data?.data) ? data.data : []
    const meta = data?.meta || data

    users.value = showArchived.value ? list : list.filter((u) => !isArchived(u))
    pagination.value = {
      current_page: Number(meta?.current_page ?? targetPage) || 1,
      last_page: Number(meta?.last_page ?? 1) || 1,
      per_page: Number(meta?.per_page ?? pagination.value.per_page) || 25,
      total: Number(meta?.total ?? users.value.length) || 0,
      from: Number(meta?.from ?? (users.value.length ? 1 : 0)) || 0,
      to: Number(meta?.to ?? users.value.length) || 0,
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

watch([statusFilter, showArchived], () => {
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
  newUser.value = { employee_id: '', email: '', role: 'operador' }
  showCreateModal.value = true
}

const openEmailModal = (user) => {
  error.value = ''
  emailTarget.value = user
  emailForm.value = user.email || ''
  showEmailModal.value = true
}

const openArchiveModal = (user) => {
  error.value = ''
  archiveTarget.value = user
  showArchiveModal.value = true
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
    success.value = `Usuario ${displayName} actualizado (${statusLabel(user)}).`
    await fetchUsers(pagination.value.current_page)
  } catch (e) {
    error.value = extractErrorMessage(e, 'No se pudo actualizar el usuario.')
  }
}

const submitEmailUpdate = async () => {
  if (!emailTarget.value) return
  error.value = ''
  success.value = ''
  activationUrlPreview.value = ''
  updatingEmail.value = true
  try {
    const { data } = await api.patch(`/users/${emailTarget.value.id}/email`, {
      email: emailForm.value.trim(),
    })
    success.value = data.message || 'Correo actualizado.'
    activationUrlPreview.value = data.activation_url || ''
    showEmailModal.value = false
    emailTarget.value = null
    await fetchUsers(pagination.value.current_page)
  } catch (e) {
    error.value = extractErrorMessage(e, 'No se pudo actualizar el correo.')
  } finally {
    updatingEmail.value = false
  }
}

const confirmArchiveReplacement = async () => {
  if (!archiveTarget.value) return
  error.value = ''
  success.value = ''
  activationUrlPreview.value = ''
  archivingId.value = archiveTarget.value.id
  try {
    const { data } = await api.post(`/users/${archiveTarget.value.id}/archive-replacement`)
    success.value = data.message || 'Cuenta archivada para reemplazo.'
    showArchiveModal.value = false
    archiveTarget.value = null
    await fetchUsers(pagination.value.current_page)
  } catch (e) {
    error.value = extractErrorMessage(e, 'No se pudo archivar la cuenta.')
  } finally {
    archivingId.value = null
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
    error.value = extractErrorMessage(e, 'No se pudo reenviar la activación.')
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
    newUser.value = { employee_id: '', email: '', role: 'operador' }
    await fetchUsers(1)
  } catch (e) {
    error.value = extractErrorMessage(e, 'No se pudo crear el usuario.')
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
          Vinculación a funcionario, activación por correo, reemplazo controlado y asignación de roles
        </p>
      </div>
      <div class="flex flex-wrap items-center gap-2">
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
        <label class="inline-flex items-center gap-1.5 text-xs text-slate-600 bg-white border border-slate-300 rounded-lg px-3 py-2 cursor-pointer">
          <input v-model="showArchived" type="checkbox" class="rounded" />
          Ver archivados
        </label>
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
            class="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 text-white px-4 py-2 text-xs font-semibold hover:bg-emerald-700"
          >
            <UserPlus class="w-3.5 h-3.5 shrink-0" />
            Nuevo Usuario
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
            <tr
              v-for="u in users"
              :key="u.id"
              :class="isArchived(u) ? 'bg-slate-50/70 text-slate-500' : 'hover:bg-slate-50'"
              class="border-b border-slate-100"
            >
              <td class="p-3 font-semibold text-slate-900">
                {{ u.employee?.full_name || u.name || u.username || u.email }}
              </td>
              <td class="p-3 text-slate-600">{{ u.employee?.ci || u.ci || '-' }} · {{ u.email }}</td>
              <td class="p-3 text-slate-500">
                {{ u.employee?.department?.area?.eod?.name || '-' }} / {{ u.employee?.department?.name || '-' }}
              </td>
              <td class="p-3">
                <select
                  v-model="u.role"
                  :disabled="u.role === 'root' || isArchived(u)"
                  class="rounded border border-slate-300 px-2 py-1 bg-white disabled:opacity-50"
                >
                  <option v-for="r in roleOptions" :key="r.value" :value="r.value">{{ r.label }}</option>
                  <option v-if="u.role === 'root'" value="root">Root</option>
                </select>
              </td>
              <td class="p-3">
                <span 
                  v-if="isArchived(u)"
                  class="inline-flex items-center gap-1 rounded-full bg-slate-200 text-slate-700 px-2.5 py-0.5 text-[11px] font-semibold"
                >
                  <Archive class="w-3 h-3 shrink-0" />
                  Archivado
                </span>
                <select
                  v-else
                  v-model="u.account_status"
                  :disabled="u.role === 'root'"
                  class="rounded border border-slate-300 px-2 py-1 bg-white disabled:opacity-50"
                >
                  <option v-for="s in statusOptions" :key="s.value" :value="s.value">{{ s.label }}</option>
                </select>
              </td>
              <td class="p-3 text-right whitespace-nowrap space-x-1">
                <template v-if="isArchived(u)">
                  <span class="inline-flex items-center gap-1 text-[11px] text-slate-400 italic">
                    <ShieldCheck class="w-3.5 h-3.5 shrink-0" />
                    Solo auditoría
                  </span>
                </template>
                <template v-else>
                  <button
                    type="button"
                    title="Editar correo"
                    :disabled="u.role === 'root'"
                    @click="openEmailModal(u)"
                    class="inline-flex items-center gap-1 rounded border border-slate-300 text-slate-700 px-2 py-1 text-[11px] font-semibold hover:bg-slate-50 disabled:opacity-40"
                  >
                    <Mail class="w-3.5 h-3.5 shrink-0" />
                    Editar correo
                  </button>

                  <button
                    type="button"
                    title="Reenviar enlace de activación"
                    :disabled="u.role === 'root' || resendingId === u.id"
                    @click="resendActivation(u)"
                    class="inline-flex items-center gap-1 rounded border border-slate-300 text-slate-700 px-2 py-1 text-[11px] font-semibold hover:bg-slate-50 disabled:opacity-40"
                  >
                    <Send class="w-3.5 h-3.5 shrink-0" />
                    {{ resendingId === u.id ? 'Enviando...' : 'Reenviar' }}
                  </button>

                  <button
                    v-if="u.account_status === 'suspended'"
                    type="button"
                    title="Archivar y reemplazar"
                    :disabled="u.role === 'root' || archivingId === u.id"
                    @click="openArchiveModal(u)"
                    class="inline-flex items-center gap-1 rounded border border-amber-300 bg-amber-50 text-amber-800 px-2 py-1 text-[11px] font-semibold hover:bg-amber-100 disabled:opacity-40"
                  >
                    <Archive class="w-3.5 h-3.5 shrink-0" />
                    Archivar
                  </button>

                  <button
                    type="button"
                    title="Guardar rol y estado"
                    :disabled="u.role === 'root'"
                    @click="saveUser(u)"
                    class="inline-flex items-center gap-1 rounded bg-emerald-600 text-white px-2.5 py-1 text-[11px] font-semibold hover:bg-emerald-700 disabled:opacity-40"
                  >
                    <Check class="w-3.5 h-3.5 shrink-0" />
                    Guardar
                  </button>
                </template>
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
          v-if="archivedEmployeeWarning"
          class="rounded-lg bg-amber-50 border border-amber-200 p-2.5 text-[11px] text-amber-900"
        >
          Este funcionario tiene una cuenta archivada previa. Se emitirá una cuenta nueva conservando el historial anterior.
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

    <!-- Modal Editar Correo -->
    <div v-if="showEmailModal && emailTarget" class="fixed inset-0 bg-slate-900/50 flex items-center justify-center p-4 z-50">
      <form @submit.prevent="submitEmailUpdate" class="bg-white rounded-xl border border-slate-200 max-w-md w-full p-6 space-y-3 text-xs">
        <div class="flex items-center justify-between">
          <h2 class="text-sm font-bold text-slate-900">Editar correo electrónico</h2>
          <button type="button" @click="showEmailModal = false" class="text-slate-400 hover:text-slate-700">✕</button>
        </div>

        <p class="text-[11px] text-slate-600">
          Usuario: <strong class="text-slate-800">{{ emailTarget.employee?.full_name || emailTarget.name || emailTarget.username }}</strong>
        </p>

        <div
          v-if="emailTarget.account_status === 'active'"
          class="rounded-lg bg-amber-50 border border-amber-200 p-2.5 text-[11px] text-amber-900"
        >
          Esta cuenta está <strong>Activa</strong>. Al cambiar el correo se cerrarán sus sesiones, pasará a <strong>Pendiente</strong> y se enviará un enlace de revalidación.
        </div>

        <div>
          <label class="block font-semibold text-slate-700 mb-1">Nuevo correo institucional</label>
          <input
            v-model="emailForm"
            type="email"
            required
            class="w-full rounded border border-slate-300 px-3 py-2"
          />
        </div>

        <div class="flex justify-end gap-2 pt-2">
          <button type="button" @click="showEmailModal = false" class="px-3 py-2 rounded border border-slate-300">
            Cancelar
          </button>
          <button type="submit" :disabled="updatingEmail" class="px-4 py-2 rounded bg-indigo-600 text-white font-semibold disabled:opacity-60">
            {{ updatingEmail ? 'Guardando...' : 'Guardar y reenviar' }}
          </button>
        </div>
      </form>
    </div>

    <!-- Modal Archivar para Reemplazo -->
    <div v-if="showArchiveModal && archiveTarget" class="fixed inset-0 bg-slate-900/50 flex items-center justify-center p-4 z-50">
      <div class="bg-white rounded-xl border border-slate-200 max-w-md w-full p-6 space-y-3 text-xs">
        <div class="flex items-center justify-between">
          <h2 class="text-sm font-bold text-slate-900">Archivar cuenta para reemplazo</h2>
          <button type="button" @click="showArchiveModal = false" class="text-slate-400 hover:text-slate-700">✕</button>
        </div>

        <p class="text-[11px] text-slate-600 leading-relaxed">
          Se archivará la cuenta <strong class="text-slate-800">{{ archiveTarget.email }}</strong>, se revocarán sus tokens activos y se conservará el vínculo con el funcionario para auditoría. Luego podrás crear una nueva cuenta con otro correo.
        </p>

        <div class="flex justify-end gap-2 pt-2">
          <button type="button" @click="showArchiveModal = false" class="px-3 py-2 rounded border border-slate-300">
            Cancelar
          </button>
          <button
            type="button"
            :disabled="archivingId === archiveTarget.id"
            @click="confirmArchiveReplacement"
            class="px-4 py-2 rounded bg-amber-600 text-white font-semibold hover:bg-amber-700 disabled:opacity-60"
          >
            {{ archivingId === archiveTarget.id ? 'Archivando...' : 'Confirmar archivo' }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>