<script setup>
import { ref } from 'vue'
import api from '../api/axios'

const email = ref('')
const loading = ref(false)
const sent = ref(false)
const error = ref('')

const submit = async () => {
  error.value = ''
  loading.value = true
  try {
    await api.post('/auth/forgot-password', { email: email.value.trim() })
    sent.value = true
  } catch (e) {
    error.value = e?.response?.data?.message || 'No se pudo procesar la solicitud.'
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
          <h1 class="text-lg font-bold text-slate-900">Recuperar contraseña</h1>
          <p class="text-xs text-slate-500">
            Te enviaremos un enlace para restablecer tu acceso
          </p>
        </div>

        <div
          v-if="sent"
          class="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-3 text-xs font-medium text-emerald-700 text-center"
        >
          Si la cuenta está registrada, recibirás instrucciones en tu correo.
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
            <label for="forgot-email" class="block font-semibold text-slate-700 mb-1">
              Correo registrado
            </label>
            <input
              id="forgot-email"
              v-model="email"
              type="email"
              required
              placeholder="usuario@msp.gob.ec"
              class="w-full rounded-xl border border-slate-300 bg-slate-50/60 px-3.5 py-2.5 text-sm text-slate-800 focus:bg-white focus:border-sky-600 focus:ring-2 focus:ring-sky-600/15 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            :disabled="loading"
            class="w-full rounded-xl bg-sky-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-sky-800 disabled:opacity-60 transition"
          >
            {{ loading ? 'Enviando...' : 'Enviar enlace' }}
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