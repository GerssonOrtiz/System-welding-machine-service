import { NextRequest, NextResponse } from 'next/server'
import { requireAuth } from '@/lib/api/auth'

export async function GET(request: NextRequest) {
  try {
    const authResult = await requireAuth()
    if (!authResult.ok) return authResult.error
    const { supabase } = authResult.ctx

    const { searchParams } = new URL(request.url)
    const rawBrand = searchParams.get('brand')
    const brand = rawBrand ? rawBrand.trim().toUpperCase() : null

    const { data, error } = await (supabase as any).rpc('get_distinct_models', {
      p_brand: brand || null,
    })

    if (error) {
      console.error('[GET /api/catalog/models] RPC error:', error)
      return NextResponse.json({ success: false, error: 'Error al obtener modelos' }, { status: 500 })
    }

    const allModels = ((data || []) as Array<{ model: string }>)
      .map(item => item.model)
      .filter(model => model && model !== 'S/M')

    return NextResponse.json({
      success: true,
      data: allModels
    })

  } catch (err) {
    console.error('[GET /api/catalog/models] Unexpected error:', err)
    return NextResponse.json({ success: false, error: 'Error interno del servidor' }, { status: 500 })
  }
}
