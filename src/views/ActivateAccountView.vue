<script setup>
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import api from '../api/axios'

const route = useRoute()
const router = useRouter()

const token = computed(() => String(route.query.token || ''))
const email = ref(String(route.query.email || ''))
const password = ref('')
const passwordConfirmation = ref('')
const showPassword = ref(false)
const loading = ref(false)
const error = ref('')
const done = ref(false)

const submit = async () => {
  error.value = ''

  if (!token.value) {
    error.value = 'El enlace de activación es inválido o está incompleto.'
    return
  }
  if (password.value.length < 8) {
    error.value = 'La contraseña debe tener al menos 8 caracteres.'
    return
  }
  if (password.value !== passwordConfirmation.value) {
    error.value = 'Las contraseñas no coinciden.'
    return
  }

  loading.value = true
  try {
    await api.post('/auth/activate-password', {
      token: token.value,
      email: email.value.trim(),
      password: password.value,
      password_confirmation: passwordConfirmation.value,
    })
    done.value = true
  } catch (e) {
    const errs = e?.response?.data?.errors
    error.value =
      (errs && Object.values(errs)[0]?.[0]) ||
      e?.response?.data?.message ||
      'No se pudo activar la cuenta.'
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="min-h-screen bg-linear-to-br from-slate-50 via-sky-50/40 to-slate-100 text-slate-800 flex items-center justify-center p-4 antialiased">
    <div class="w-full max-w-md bg-white rounded-2xl border border-slate-200/80 shadow-lg shadow-slate-200/60 overflow-hidden">
      <div class="h-1.5 bg-linear-to-r from-sky-700 via-indigo-600 to-teal-600" />

      <div class="p-7 sm:p-8 space-y-5">
        <div class="text-center space-y-2">
          <div class="mx-auto w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200/80 flex items-center justify-center font-extrabold text-sm">
            SB
          </div>
          <h1 class="text-lg font-bold text-slate-900">Activar cuenta</h1>
          <p class="text-xs text-slate-500">
            Define tu contraseña personal · Ministerio de Salud Pública
          </p>
        </div>

        <div v-if="done" class="space-y-4 text-center">
          <div class="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-3 text-xs font-medium text-emerald-700">
            Contraseña configurada correctamente. Ya puedes iniciar sesión.
          </div>
          <button
            type="button"
            @click="router.push('/login')"
            class="w-full rounded-xl bg-sky-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-sky-800 transition"
          >
            Ir a Iniciar Sesión
          </button>
        </div>

        <form v-else @submit.prevent="submit" class="space-y-3.5 text-xs">
          <div
            v-if="error"
            role="alert"
            class="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 font-medium text-rose-700"
          >
            {{ error }}
          </div>

          <div>
            <label for="activate-email" class="block font-semibold text-slate-700 mb-1">
              Correo institucional
            </label>
            <input
              id="activate-email"
              v-model="email"
              type="email"
              required
              placeholder="usuario@msp.gob.ec"
              class="w-full rounded-xl border border-slate-300 bg-slate-50/60 px-3.5 py-2.5 text-sm text-slate-800 focus:bg-white focus:border-sky-600 focus:ring-2 focus:ring-sky-600/15 focus:outline-none"
            />
          </div>

          <div>
            <label for="activate-password" class="block font-semibold text-slate-700 mb-1">
              Nueva contraseña
            </label>
            <div class="relative">
              <input
                id="activate-password"
                v-model="password"
                :type="showPassword ? 'text' : 'password'"
                required
                minlength="8"
                placeholder="Mínimo 8 caracteres"
                class="w-full rounded-xl border border-slate-300 bg-slate-50/60 pl-3.5 pr-16 py-2.5 text-sm text-slate-800 focus:bg-white focus:border-sky-600 focus:ring-2 focus:ring-sky-600/15 focus:outline-none"
              />
              <button
                type="button"
                @click="showPassword = !showPassword"
                class="absolute inset-y-0 right-0 px-3 text-[11px] font-semibold text-slate-500 hover:text-slate-800"
              >
                {{ showPassword ? 'Ocultar' : 'Ver' }}
              </button>
            </div>
          </div>

          <div>
            <label for="activate-confirm" class="block font-semibold text-slate-700 mb-1">
              Confirmar contraseña
            </label>
            <input
              id="activate-confirm"
              v-model="passwordConfirmation"
              :type="showPassword ? 'text' : 'password'"
              required
              minlength="8"
              placeholder="Repite tu contraseña"
              class="w-full rounded-xl border border-slate-300 bg-slate-50/60 px-3.5 py-2.5 text-sm text-slate-800 focus:bg-white focus:border-sky-600 focus:ring-2 focus:ring-sky-600/15 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            :disabled="loading"
            class="w-full rounded-xl bg-sky-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-sky-800 disabled:opacity-60 transition"
          >
            {{ loading ? 'Guardando...' : 'Guardar contraseña y activar' }}
          </button>
        </form>

        <div class="pt-2 border-t border-slate-100 text-center">
          <router-link to="/login" class="text-xs font-semibold text-sky-700 hover:underline">
            Volver al inicio de sesión
          </router-link>
        </div>
      </div>
    </div>
  </div>
</template>