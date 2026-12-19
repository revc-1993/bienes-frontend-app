import { defineStore } from 'pinia'
import api from '../api/axios'

export const useAuthStore = defineStore('auth', {
  state: () => ({
    token: localStorage.getItem('token') || null,
    user: JSON.parse(localStorage.getItem('user') || 'null'),
  }),
  getters: {
    isAuthenticated: (state) => !!state.token,
    userRole: (state) => state.user?.role || state.user?.roles?.[0]?.name || 'operador',
    userName: (state) => state.user?.name || state.user?.email || 'Usuario',
    userEod: (state) => {
      const u = state.user || {}
      const eod =
        u.eod ||
        u.employee?.eod ||
        u.employee?.department?.area?.eod ||
        u.department?.area?.eod ||
        null

      if (eod && typeof eod === 'object') {
        return {
          code: eod.code || eod.prefix || '',
          name: eod.name || eod.description || '',
        }
      }

      const fallbackCode = u.eod_code || u.eod_prefix || u.employee?.eod_code || ''
      const fallbackName = u.eod_name || u.employee?.eod_name || ''
      return fallbackCode || fallbackName ? { code: fallbackCode, name: fallbackName } : null
    },
  },
  actions: {
    async login(credentials) {
      const { data } = await api.post('/auth/login', credentials)
      const token = data.token || data.access_token
      const user = data.user || data.data?.user || null

      this.token = token
      this.user = user
      localStorage.setItem('token', token)
      if (user) {
        localStorage.setItem('user', JSON.stringify(user))
      }
      return data
    },
    logout() {
      this.token = null
      this.user = null
      localStorage.removeItem('token')
      localStorage.removeItem('user')
    },
  },
})