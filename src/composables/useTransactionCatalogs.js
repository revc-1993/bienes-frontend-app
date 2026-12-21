import { computed, ref } from 'vue'
import api from '../api/axios'

export function formatEmployee(emp) {
  if (!emp) return 'Sin asignar'
  const fullName =
    [emp.name, emp.lastname].filter(Boolean).join(' ').trim() ||
    emp.full_name ||
    'Funcionario'
  return emp.ci ? `${fullName} (${emp.ci})` : fullName
}

export function formatCategory(cat) {
  if (!cat) return '—'
  return cat.name || cat.description || `Categoría #${cat.id}`
}

export function getAssetCustodian(asset) {
  return asset?.current_employee || asset?.employee || asset?.custodian || null
}

export function getAssetCustodianId(asset) {
  const emp = getAssetCustodian(asset)
  if (emp?.id) return String(emp.id)
  if (asset?.current_employee_id) return String(asset.current_employee_id)
  if (asset?.employee_id) return String(asset.employee_id)
  return ''
}

export function isAssetAssigned(asset) {
  return Boolean(getAssetCustodianId(asset))
}

export function useTransactionCatalogs({ mode, onError }) {
  const employees = ref([])
  const categories = ref([])
  const loadingCategories = ref(false)
  const productSearch = ref('')
  const products = ref([])
  const loadingProducts = ref(false)
  const selectedProductIds = ref([])
  const selectedProductsMap = ref({})

  const isCharacteristics = computed(() => mode.value === 'characteristics')
  const isReleaseOrTransfer = computed(() =>
    ['descargo', 'cambio_custodio'].includes(mode.value)
  )

  const employeeById = computed(() => {
    const map = new Map()
    for (const emp of employees.value) {
      map.set(String(emp.id), emp)
    }
    return map
  })

  const categoryById = computed(() => {
    const map = new Map()
    for (const cat of categories.value) {
      map.set(String(cat.id), cat)
    }
    return map
  })

  const resolveAssetById = (id) =>
    selectedProductsMap.value[id] || products.value.find((p) => p.id === id) || null

  const selectedAssets = computed(() =>
    selectedProductIds.value.map(resolveAssetById).filter(Boolean)
  )

  const primaryAsset = computed(() => selectedAssets.value[0] || null)

  const lockedCustodianId = computed(() => {
    if (!isReleaseOrTransfer.value) return ''
    for (const asset of selectedAssets.value) {
      const custId = getAssetCustodianId(asset)
      if (custId) return custId
    }
    return ''
  })

  const lockedCustodianLabel = computed(() => {
    const custId = lockedCustodianId.value
    if (!custId) return ''
    const found = selectedAssets.value.find(
      (a) => getAssetCustodianId(a) === custId
    )
    const emp = found ? getAssetCustodian(found) : null
    if (emp) return formatEmployee(emp)
    const fromCatalog = employeeById.value.get(custId)
    return fromCatalog ? formatEmployee(fromCatalog) : `ID #${custId}`
  })

  const getAssetSelectionState = (asset) => {
    const custId = getAssetCustodianId(asset)
    if (mode.value === 'encargo' && custId) {
      return { disabled: true, reason: 'Ya tiene custodio asignado' }
    }
    if (isReleaseOrTransfer.value) {
      if (!custId) return { disabled: true, reason: 'Sin custodio asignado' }
      if (lockedCustodianId.value && custId !== lockedCustodianId.value) {
        return { disabled: true, reason: 'Pertenece a otro custodio' }
      }
    }
    return { disabled: false, reason: '' }
  }

  const fetchEmployees = async () => {
    try {
      const { data } = await api.get('/catalogs/employees', {
        params: { per_page: 200 },
      })
      employees.value = Array.isArray(data?.data)
        ? data.data
        : Array.isArray(data)
          ? data
          : []
    } catch {
      employees.value = []
    }
  }

  const fetchCategories = async () => {
    loadingCategories.value = true
    try {
      let data
      try {
        const res = await api.get('/catalogs/categories', {
          params: { per_page: 200 },
        })
        data = res.data
      } catch {
        const res = await api.get('/categories', { params: { per_page: 200 } })
        data = res.data
      }
      categories.value = Array.isArray(data?.data)
        ? data.data
        : Array.isArray(data)
          ? data
          : []
    } catch {
      categories.value = []
    } finally {
      loadingCategories.value = false
    }
  }

  const fetchProducts = async () => {
    loadingProducts.value = true
    try {
      const params = { per_page: 25, only_active: 1 }
      if (productSearch.value.trim()) params.search = productSearch.value.trim()
      const { data } = await api.get('/products', { params })
      const list = Array.isArray(data?.data) ? data.data : []
      products.value = list
      for (const item of list) {
        selectedProductsMap.value[item.id] = {
          ...selectedProductsMap.value[item.id],
          ...item,
        }
      }
    } catch (e) {
      onError?.(e.response?.data?.message || 'No se pudieron cargar los bienes.')
    } finally {
      loadingProducts.value = false
    }
  }

  const loadInitialProductFromQuery = async (productId, onCustodianDetected) => {
    const id = Number(productId)
    if (!id) return
    try {
      const { data } = await api.get(`/products/${id}`)
      const asset = data?.data && typeof data.data === 'object' ? data.data : data
      if (!asset?.id) return

      selectedProductsMap.value[asset.id] = asset
      if (mode.value === 'encargo' && isAssetAssigned(asset)) {
        onError?.(
          'El bien consultado ya tiene un custodio asignado y no puede encargarse.'
        )
        return
      }
      if (isReleaseOrTransfer.value && !isAssetAssigned(asset)) {
        onError?.('El bien consultado no tiene custodio asignado.')
        return
      }
      selectedProductIds.value = [asset.id]
      if (mode.value === 'cambio_custodio') {
        const custId = getAssetCustodianId(asset)
        if (custId) onCustodianDetected?.(custId)
      }
    } catch {
      // Si no existe, se ignora y el usuario puede buscarlo
    }
  }

  const toggleProductSelection = (asset, onCustodianDetected) => {
    onError?.('')
    selectedProductsMap.value[asset.id] = {
      ...selectedProductsMap.value[asset.id],
      ...asset,
    }

    if (isCharacteristics.value) {
      selectedProductIds.value =
        selectedProductIds.value[0] === asset.id ? [] : [asset.id]
      return
    }

    const state = getAssetSelectionState(asset)
    if (state.disabled) {
      onError?.(
        mode.value === 'encargo'
          ? 'Solo se pueden asignar bienes que no tengan ningún funcionario asignado.'
          : state.reason === 'Sin custodio asignado'
            ? 'No se pueden seleccionar bienes que no tengan un custodio asignado.'
            : 'Solo puedes seleccionar bienes que pertenezcan al mismo custodio actual.'
      )
      return
    }

    const idx = selectedProductIds.value.indexOf(asset.id)
    if (idx >= 0) {
      selectedProductIds.value.splice(idx, 1)
      if (mode.value === 'cambio_custodio' && !selectedProductIds.value.length) {
        onCustodianDetected?.('')
      }
      return
    }

    selectedProductIds.value.push(asset.id)
    if (mode.value === 'cambio_custodio') {
      const custId = getAssetCustodianId(asset)
      if (custId) onCustodianDetected?.(custId)
    }
  }

  const reconcileSelectionForMode = (newMode, onCustodianDetected) => {
    if (newMode === 'characteristics') {
      selectedProductIds.value = selectedProductIds.value.slice(0, 1)
      return
    }

    if (newMode === 'encargo') {
      selectedProductIds.value = selectedAssets.value
        .filter((a) => !isAssetAssigned(a))
        .map((a) => a.id)
      return
    }

    if (['descargo', 'cambio_custodio'].includes(newMode)) {
      const assigned = selectedAssets.value.filter(isAssetAssigned)
      const firstCust = assigned.map(getAssetCustodianId).find(Boolean) || ''
      selectedProductIds.value = firstCust
        ? assigned
            .filter((a) => getAssetCustodianId(a) === firstCust)
            .map((a) => a.id)
        : []

      if (newMode === 'cambio_custodio') {
        onCustodianDetected?.(firstCust)
      }
    }
  }

  return {
    employees,
    categories,
    loadingCategories,
    productSearch,
    products,
    loadingProducts,
    selectedProductIds,
    selectedProductsMap,
    employeeById,
    categoryById,
    selectedAssets,
    primaryAsset,
    lockedCustodianId,
    lockedCustodianLabel,
    isAssetAssigned,
    getAssetCustodian,
    getAssetCustodianId,
    getAssetSelectionState,
    fetchEmployees,
    fetchCategories,
    fetchProducts,
    loadInitialProductFromQuery,
    toggleProductSelection,
    reconcileSelectionForMode,
  }
}