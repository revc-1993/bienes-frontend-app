<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '../stores/auth'

const auth = useAuthStore()
const router = useRouter()

const login = ref('')
const password = ref('')
const loading = ref(false)
const error = ref('')

const submit = async () => {
  error.value = ''
  loading.value = true
  try {
    await auth.login({ login: login.value.trim(), password: password.value })
    router.push('/dashboard')
  } catch (e) {
    const data = e.response?.data
    error.value =
      data?.errors?.login?.[0] ||
      data?.errors?.password?.[0] ||
      data?.message ||
      'Credenciales inválidas.'
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="min-h-screen bg-slate-100 flex items-center justify-center px-4">
    <div class="w-full max-w-md bg-white rounded-xl shadow-sm border border-slate-200 p-8">
      <div class="text-center mb-6">
        <div class="w-12 h-12 mx-auto mb-3 rounded-xl border-2 border-indigo-600 text-indigo-600 flex items-center justify-center font-bold">
          RF
        </div>
        <h1 class="text-xl font-extrabold tracking-wide text-slate-900">
          RACKFLASH<span class="text-indigo-600">LITE</span>
        </h1>
        <p class="text-xs text-slate-500 mt-1">Sistema de Gestión de Activo Fijo</p>
      </div>

      <div v-if="error" class="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs">
        {{ error }}
      </div>

      <form @submit.prevent="submit" class="space-y-4">
        <div>
          <label class="block text-xs font-semibold text-slate-700 mb-1.5">Usuario o Correo (CI / Email)</label>
          <input
            v-model="login"
            type="text"
            required
            placeholder="admin@institucion.gob.ec o cédula"
            class="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>

        <div>
          <label class="block text-xs font-semibold text-slate-700 mb-1.5">Contraseña</label>
          <input
            v-model="password"
            type="password"
            required
            placeholder="Tu contraseña"
            class="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>

        <button
          :disabled="loading"
          type="submit"
          class="w-full rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-sm py-2.5 disabled:opacity-60 transition"
        >
          {{ loading ? 'Ingresando...' : 'Iniciar Sesión' }}
        </button>
      </form>
    </div>
  </div>
</template>