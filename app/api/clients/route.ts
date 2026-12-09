import { NextRequest, NextResponse } from 'next/server'
import { requireAuth } from '@/lib/api/auth'

export async function GET(request: NextRequest) {
  try {
    const authResult = await requireAuth()
    if (!authResult.ok) return authResult.error
    const { supabase } = authResult.ctx

    // 2. Obtener nombres únicos de clientes via RPC (SELECT DISTINCT en Postgres)
    const { data, error } = await (supabase as any).rpc('get_distinct_clients')

    if (error) {
      console.error('[GET /api/clients] RPC error:', error)
      return NextResponse.json({ success: false, error: 'Error al obtener clientes' }, { status: 500 })
    }

    const clients = ((data || []) as Array<{
      client_name: string
      client_document: string | null
      client_email: string | null
      client_phone: string | null
    }>)
      .filter(item => Boolean(item.client_name))
      .map(item => ({
        client_name: item.client_name,
        client_document: item.client_document || '',
        client_email: item.client_email || '',
        client_phone: item.client_phone || '',
      }))

    return NextResponse.json({
      success: true,
      data: clients
    })

  } catch (err) {
    console.error('[GET /api/clients] Unexpected error:', err)
    return NextResponse.json({ success: false, error: 'Error interno del servidor' }, { status: 500 })
  }
}
