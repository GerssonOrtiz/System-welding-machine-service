// hooks/useCatalogs.ts
import useSWR from 'swr'

const catalogFetcher = async (url: string) => {
  const res = await fetch(url)
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`)
  }
  const json = await res.json()
  if (!json.success) {
    throw new Error(json.error || 'Error al cargar catálogo')
  }
  return json.data
}

const CATALOG_SWR_OPTIONS = {
  dedupingInterval: 60_000,
  revalidateOnFocus: false,
}

export function useWorkflowStates(fallbackData?: any[], enabled: boolean = true) {
  const { data, error, isLoading, mutate } = useSWR<any[]>(
    enabled ? '/api/workflow/states' : null,
    catalogFetcher,
    {
      ...CATALOG_SWR_OPTIONS,
      ...(fallbackData ? { fallbackData } : {}),
    }
  )

  return {
    states: data || [],
    isLoading,
    isError: Boolean(error),
    mutate,
  }
}

export function useTechnicians(enabled: boolean = true) {
  const { data, error, isLoading } = useSWR<Array<{ id: number; username: string }>>(
    enabled ? '/api/users/technicians' : null,
    async (url: string) => {
      const raw = await catalogFetcher(url)
      return (raw || []).map((t: any) => ({
        id: parseInt(t.id, 10),
        username: t.username,
      }))
    },
    CATALOG_SWR_OPTIONS
  )

  return {
    technicians: data || [],
    isLoading,
    isError: Boolean(error),
  }
}

export function useCatalogBrands() {
  const { data, error, isLoading } = useSWR<string[]>(
    '/api/catalog/brands',
    catalogFetcher,
    CATALOG_SWR_OPTIONS
  )

  return {
    brands: data || [],
    isLoading,
    isError: Boolean(error),
  }
}

export function useCatalogModels(brand?: string) {
  const url = brand
    ? `/api/catalog/models?brand=${encodeURIComponent(brand)}`
    : '/api/catalog/models'

  const { data, error, isLoading } = useSWR<string[]>(
    url,
    catalogFetcher,
    CATALOG_SWR_OPTIONS
  )

  return {
    models: data || [],
    isLoading,
    isError: Boolean(error),
  }
}

export interface ClientCatalogItem {
  client_name: string
  client_document: string
  client_email: string
  client_phone: string
}

export function useClients() {
  const { data, error, isLoading } = useSWR<ClientCatalogItem[]>(
    '/api/clients',
    catalogFetcher,
    CATALOG_SWR_OPTIONS
  )

  return {
    clients: data || [],
    isLoading,
    isError: Boolean(error),
  }
}
