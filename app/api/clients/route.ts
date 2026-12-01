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

    const clientNames = ((data || []) as Array<{ client_name: string }>)
      .map(item => item.client_name)
      .filter(Boolean)

    return NextResponse.json({
      success: true,
      data: clientNames
    })

  } catch (err) {
    console.error('[GET /api/clients] Unexpected error:', err)
    return NextResponse.json({ success: false, error: 'Error interno del servidor' }, { status: 500 })
  }
}
