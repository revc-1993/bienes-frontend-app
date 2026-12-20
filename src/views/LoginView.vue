<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '../stores/auth'

const router = useRouter()
const auth = useAuthStore()

const identifier = ref('')
const password = ref('')
const showPassword = ref(false)
const remember = ref(true)
const loading = ref(false)
const error = ref('')

const handleSubmit = async () => {
  error.value = ''
  const trimmedId = identifier.value.trim()

  if (!trimmedId || !password.value) {
    error.value = 'Ingresa tu usuario/correo o cédula y tu contraseña.'
    return
  }

  loading.value = true
  try {
    if (typeof auth.login === 'function') {
      await auth.login({
        login: trimmedId,
        email: trimmedId,
        password: password.value,
        remember: remember.value,
      })
    }
    router.push('/dashboard')
  } catch (e) {
    const errs = e?.response?.data?.errors
    const firstErr = errs ? Object.values(errs)[0]?.[0] : null
    error.value =
      firstErr ||
      e?.response?.data?.message ||
      e?.message ||
      'No se pudo iniciar sesión. Verifica tus credenciales.'
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="min-h-screen bg-linear-to-br from-slate-50 via-sky-50/40 to-slate-100 text-slate-800 flex items-center justify-center p-4 antialiased">
    <div class="w-full max-w-md bg-white rounded-2xl border border-slate-200/80 shadow-lg shadow-slate-200/60 overflow-hidden">
      <!-- Franja superior suave -->
      <div class="h-1.5 bg-linear-to-r from-sky-700 via-indigo-600 to-teal-600" />

      <div class="p-7 sm:p-8 space-y-6">
        <!-- Encabezado -->
        <div class="text-center space-y-3">
          <div class="mx-auto w-14 h-14 rounded-2xl bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200/80 flex items-center justify-center">
            <span class="text-base font-extrabold tracking-tight">SB</span>
          </div>

          <div class="space-y-1">
            <h1 class="text-xl font-bold tracking-wide text-slate-800">
              SISTEMA DE BIENES
            </h1>
            <p class="text-xs font-semibold uppercase tracking-[0.12em] text-sky-700">
              Ministerio de Salud Pública
            </p>
            <p class="text-xs text-slate-500 pt-0.5">
              Control de Activo Fijo, Custodios y Regularización
            </p>
          </div>
        </div>

        <!-- Mensaje de error -->
        <div
          v-if="error"
          role="alert"
          class="rounded-xl border border-rose-200 bg-rose-50/90 px-3.5 py-2.5 text-xs font-medium text-rose-700 flex items-start gap-2"
        >
          <svg class="w-4 h-4 shrink-0 mt-0.5 text-rose-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path stroke-linecap="round" stroke-linejoin="round" d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z" />
          </svg>
          <span>{{ error }}</span>
        </div>

        <!-- Formulario -->
        <form @submit.prevent="handleSubmit" class="space-y-4 text-xs">
          <div>
            <label for="login-identifier" class="block font-semibold text-slate-700 mb-1.5">
              Usuario, correo o cédula (CI)
            </label>
            <input
              id="login-identifier"
              v-model="identifier"
              type="text"
              autocomplete="username"
              required
              placeholder="admin@msp.gob.ec o 0912345678"
              class="w-full rounded-xl border border-slate-300 bg-slate-50/60 px-3.5 py-2.5 text-sm text-slate-800 placeholder:text-slate-400 focus:bg-white focus:border-sky-600 focus:ring-2 focus:ring-sky-600/15 focus:outline-none transition"
            />
          </div>

          <div>
            <label for="login-password" class="block font-semibold text-slate-700 mb-1.5">
              Contraseña
            </label>
            <div class="relative">
              <input
                id="login-password"
                v-model="password"
                :type="showPassword ? 'text' : 'password'"
                autocomplete="current-password"
                required
                placeholder="••••••••••••"
                class="w-full rounded-xl border border-slate-300 bg-slate-50/60 pl-3.5 pr-10 py-2.5 text-sm text-slate-800 placeholder:text-slate-400 focus:bg-white focus:border-sky-600 focus:ring-2 focus:ring-sky-600/15 focus:outline-none transition"
              />
              <button
                type="button"
                @click="showPassword = !showPassword"
                class="absolute inset-y-0 right-0 px-3 flex items-center text-slate-400 hover:text-slate-700"
                :aria-label="showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'"
              >
                <svg v-if="!showPassword" class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M2.036 12.322a1.012 1.012 0 010-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178z" />
                  <path stroke-linecap="round" stroke-linejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
                <svg v-else class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M3.98 8.223A10.477 10.477 0 001.934 12C3.226 16.338 7.244 19.5 12 19.5c.993 0 1.953-.138 2.863-.395M6.228 6.228A10.45 10.45 0 0112 4.5c4.756 0 8.773 3.162 10.065 7.498a10.523 10.523 0 01-4.293 5.774M6.228 6.228L3 3m3.228 3.228l3.65 3.65m7.894 7.894L21 21m-3.228-3.228l-3.65-3.65m0 0a3 3 0 10-4.243-4.243m4.242 4.242L9.88 9.88" />
                </svg>
              </button>
            </div>
          </div>

          <div class="flex items-center justify-between gap-2 pt-0.5">
            <label class="inline-flex items-center gap-2 text-slate-600 cursor-pointer select-none">
              <input
                v-model="remember"
                type="checkbox"
                class="rounded border-slate-300 text-sky-700 focus:ring-sky-600"
              />
              <span>Mantener sesión activa</span>
            </label>

            <router-link
              to="/forgot-password"
              class="font-semibold text-sky-700 hover:text-sky-800 hover:underline whitespace-nowrap"
            >
              ¿Olvidaste tu contraseña?
            </router-link>
          </div>

          <button
            type="submit"
            :disabled="loading"
            class="w-full rounded-xl bg-sky-700 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-sky-800 focus:outline-none focus:ring-2 focus:ring-sky-600/30 disabled:opacity-60 disabled:cursor-not-allowed transition"
          >
            {{ loading ? 'Ingresando...' : 'Iniciar Sesión' }}
          </button>
        </form>

        <!-- Pie institucional -->
        <div class="pt-3 border-t border-slate-100 text-center text-[11px] text-slate-400">
          Acceso restringido a personal autorizado
        </div>
      </div>
    </div>
  </div>
</template>