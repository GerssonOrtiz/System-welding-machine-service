// hooks/useEquipmentList.ts
import useSWR from 'swr'

const fetcher = async (url: string) => {
  const res = await fetch(url)
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`)
  }
  return res.json()
}

export function useEquipmentList(
  page: number = 0,
  includeDelivered: boolean = false,
  status?: string,
  serviceType?: string,
  fallbackData?: any
) {
  let url = `/api/equipment?page=${page}&include_delivered=${includeDelivered}`
  if (status) url += `&status=${encodeURIComponent(status)}`
  if (serviceType) url += `&service_type=${encodeURIComponent(serviceType)}`

  const { data, error, mutate, isLoading } = useSWR(
    url,
    fetcher,
    fallbackData ? { fallbackData } : undefined
  )

  return {
    equipments: data?.data?.equipments || [],
    total: data?.data?.total || 0,
    totalPages: data?.data?.total_pages || 0,
    isLoading,
    isError: error || (data && !data.success),
    errorMsg: data?.error,
    mutate,
  }
}

export function useDashboardStats(enabled: boolean = true) {
  const { data, error, mutate, isLoading } = useSWR(enabled ? '/api/stats' : null, fetcher)

  return {
    stats: data?.data || null,
    isLoading,
    isError: error || (data && !data.success),
    errorMsg: data?.error,
    mutate,
  }
}

export function useEquipmentSearch(query: string, includeDelivered?: boolean) {
  const trimmed = query ? query.trim() : ''
  const shouldFetch = trimmed.length >= 2
  const extra =
    typeof includeDelivered === 'boolean'
      ? `&include_delivered=${includeDelivered}`
      : ''
  const { data, error, isLoading, mutate } = useSWR(
    shouldFetch ? `/api/equipment/search?q=${encodeURIComponent(trimmed)}${extra}` : null,
    fetcher
  )

  return {
    results: data?.data?.results || [],
    total: data?.data?.total || 0,
    isLoading: shouldFetch ? isLoading : false,
    isError: error || (data && !data.success),
    errorMsg: data?.error,
    mutate,
  }
}

export function useEquipmentDetail(id: string | null, initialEquipment?: any) {
  const { data, error, mutate, isLoading, isValidating } = useSWR(
    id ? `/api/equipment/${id}/details` : null,
    fetcher,
    initialEquipment
      ? {
          fallbackData: {
            success: true,
            data: {
              equipment: initialEquipment,
              history: [],
      interventions: [],
              next_states: [],
              can_advance: false,
            },
          },
          revalidateOnMount: true,
        }
      : undefined
  )

  return {
    equipment: data?.data?.equipment || null,
    history: data?.data?.history || [],
    interventions: data?.data?.interventions || [],
    nextStates: data?.data?.next_states || [],
    canAdvance: !!data?.data?.can_advance,
    isLoading: initialEquipment ? false : isLoading,
    isValidating,
    isError: error || (data && !data.success),
    errorMsg: data?.error,
    mutate,
  }
}
