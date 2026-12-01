import { NextRequest, NextResponse } from 'next/server'
import { requireAuth } from '@/lib/api/auth'
import { canViewStats } from '@/types/user'

export async function GET(request: NextRequest) {
  try {
    const authResult = await requireAuth('role, is_active')
    if (!authResult.ok) return authResult.error
    const { supabase, profile } = authResult.ctx

    // 2. Validar roles permitidos
    if (!canViewStats(profile.role as any)) {
      return NextResponse.json({ success: false, error: 'Acceso denegado' }, { status: 403 })
    }

    // 3. Calcular KPIs globales en Postgres via RPC (SECURITY INVOKER)
    const { data: statsData, error: rpcErr } = await (supabase as any).rpc('get_workshop_stats')

    if (rpcErr) {
      console.error('[GET /api/stats] RPC error:', rpcErr)
      return NextResponse.json({ success: false, error: 'Error al consultar datos globales' }, { status: 500 })
    }

    return NextResponse.json({
      success: true,
      data: statsData,
    })

  } catch (err) {
    console.error('[GET /api/stats] Unexpected error:', err)
    return NextResponse.json({ success: false, error: 'Error interno del servidor' }, { status: 500 })
  }
}
