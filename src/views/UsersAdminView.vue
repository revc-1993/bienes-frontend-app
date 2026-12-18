<script setup>
import { onMounted, ref } from 'vue'
import api from '../api/axios'

const users = ref([])
const employees = ref([])
const search = ref('')
const statusFilter = ref('')
const loading = ref(false)
const error = ref('')
const success = ref('')

// Modal crear usuario (siempre nace en pending)
const showCreateModal = ref(false)
const creating = ref(false)
const newUser = ref({
  name: '',
  ci: '',
  email: '',
  password: '',
  password_confirmation: '',
  role: 'operador',
  employee_id: '',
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

const statusLabel = (status) =>
  statusOptions.find((s) => s.value === status)?.label || status

const fetchUsers = async () => {
  loading.value = true
  error.value = ''
  try {
    const params = { per_page: 25 }
    if (search.value.trim()) params.search = search.value.trim()
    if (statusFilter.value) params.account_status = statusFilter.value

    const { data } = await api.get('/users', { params })
    users.value = data.data || []
  } catch (e) {
    error.value = e.response?.data?.message || 'No se pudieron cargar los usuarios.'
  } finally {
    loading.value = false
  }
}

const fetchEmployees = async () => {
  try {
    const { data } = await api.get('/catalogs/employees', { params: { per_page: 100 } })
    employees.value = data.data || data || []
  } catch {
    employees.value = []
  }
}

const saveUser = async (user) => {
  error.value = ''
  success.value = ''
  try {
    await api.patch(`/users/${user.id}/approve`, {
      role: user.role,
      account_status: user.account_status,
    })
    success.value = `Usuario ${user.name || user.email} actualizado (${statusLabel(user.account_status)}).`
    await fetchUsers()
  } catch (e) {
    const errs = e.response?.data?.errors
    const firstErr = errs ? Object.values(errs)[0]?.[0] : null
    error.value = firstErr || e.response?.data?.message || 'No se pudo actualizar el usuario.'
  }
}

const createUser = async () => {
  error.value = ''
  success.value = ''
  creating.value = true
  try {
    const payload = {
      ...newUser.value,
      employee_id: newUser.value.employee_id || null,
    }
    const { data } = await api.post('/users', payload)
    success.value = data.message || 'Usuario creado en estado pendiente.'
    showCreateModal.value = false
    newUser.value = {
      name: '',
      ci: '',
      email: '',
      password: '',
      password_confirmation: '',
      role: 'operador',
      employee_id: '',
    }
    await fetchUsers()
  } catch (e) {
    const errs = e.response?.data?.errors
    const firstErr = errs ? Object.values(errs)[0]?.[0] : null
    error.value = firstErr || e.response?.data?.message || 'No se pudo crear el usuario.'
  } finally {
    creating.value = false
  }
}

onMounted(async () => {
  await Promise.all([fetchUsers(), fetchEmployees()])
})
</script>

<template>
  <div class="space-y-4">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 class="text-lg font-bold text-slate-900">Gestión de Usuarios</h1>
        <p class="text-xs text-slate-500">Alta en estado pendiente, aprobación de cuentas y asignación de roles</p>
      </div>
      <div class="flex flex-wrap gap-2">
        <input
          v-model="search"
          type="text"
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
          @click="fetchUsers"
          class="rounded-lg bg-indigo-600 text-white px-4 py-2 text-xs font-semibold hover:bg-indigo-700"
        >
          Buscar
        </button>
        <button
          @click="showCreateModal = true"
          class="rounded-lg bg-emerald-600 text-white px-4 py-2 text-xs font-semibold hover:bg-emerald-700"
        >
          + Nuevo Usuario
        </button>
      </div>
    </div>

    <div v-if="success" class="p-3 rounded-lg bg-emerald-50 text-emerald-700 text-xs">{{ success }}</div>
    <div v-if="error" class="p-3 rounded-lg bg-red-50 text-red-700 text-xs">{{ error }}</div>

    <div class="bg-white rounded-lg border border-slate-200 overflow-x-auto">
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
          <tr v-for="u in users" :key="u.id" class="border-b border-slate-100">
            <td class="p-3 font-semibold text-slate-900">
              {{ u.employee?.full_name || u.name || u.username || u.email }}
            </td>
            <td class="p-3 text-slate-600">{{ u.ci }} · {{ u.email }}</td>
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
            <td class="p-3 text-right">
              <button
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

    <!-- Modal Crear Usuario -->
    <div v-if="showCreateModal" class="fixed inset-0 bg-slate-900/50 flex items-center justify-center p-4 z-50">
      <form @submit.prevent="createUser" class="bg-white rounded-xl border border-slate-200 max-w-md w-full p-6 space-y-3 text-xs">
        <div class="flex items-center justify-between">
          <h2 class="text-sm font-bold text-slate-900">Crear usuario (inicia Pendiente)</h2>
          <button type="button" @click="showCreateModal = false" class="text-slate-400 hover:text-slate-700">✕</button>
        </div>

        <input v-model="newUser.name" required placeholder="Nombre completo" class="w-full rounded border border-slate-300 px-3 py-2" />
        <input v-model="newUser.ci" required placeholder="Cédula (CI)" class="w-full rounded border border-slate-300 px-3 py-2" />
        <input v-model="newUser.email" type="email" required placeholder="Correo electrónico" class="w-full rounded border border-slate-300 px-3 py-2" />

        <div class="grid grid-cols-2 gap-2">
          <select v-model="newUser.role" class="rounded border border-slate-300 px-3 py-2">
            <option v-for="r in roleOptions" :key="r.value" :value="r.value">{{ r.label }}</option>
          </select>
          <select v-model="newUser.employee_id" class="rounded border border-slate-300 px-3 py-2">
            <option value="">Funcionario (opcional)</option>
            <option v-for="emp in employees" :key="emp.id" :value="emp.id">
              {{ emp.full_name || `${emp.name} ${emp.lastname}` }}
            </option>
          </select>
        </div>

        <input v-model="newUser.password" type="password" required placeholder="Contraseña (mín. 8)" class="w-full rounded border border-slate-300 px-3 py-2" />
        <input v-model="newUser.password_confirmation" type="password" required placeholder="Confirmar contraseña" class="w-full rounded border border-slate-300 px-3 py-2" />

        <div class="flex justify-end gap-2 pt-2">
          <button type="button" @click="showCreateModal = false" class="px-3 py-2 rounded border border-slate-300">
            Cancelar
          </button>
          <button type="submit" :disabled="creating" class="px-4 py-2 rounded bg-indigo-600 text-white font-semibold disabled:opacity-60">
            {{ creating ? 'Creando...' : 'Crear en Pendiente' }}
          </button>
        </div>
      </form>
    </div>
  </div>
</template>