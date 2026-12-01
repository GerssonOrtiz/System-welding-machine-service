import { NextRequest, NextResponse } from 'next/server'
import { requireAuth } from '@/lib/api/auth'

export async function GET(request: NextRequest) {
  try {
    const authResult = await requireAuth()
    if (!authResult.ok) return authResult.error
    const { supabase } = authResult.ctx

    const { data, error } = await (supabase as any).rpc('get_distinct_brands')

    if (error) {
      console.error('[GET /api/catalog/brands] RPC error:', error)
      return NextResponse.json({ success: false, error: 'Error al obtener marcas' }, { status: 500 })
    }

    const allBrands = ((data || []) as Array<{ brand: string }>)
      .map(item => item.brand)
      .filter(brand => brand && brand !== 'S/M')

    return NextResponse.json({
      success: true,
      data: allBrands
    })

  } catch (err) {
    console.error('[GET /api/catalog/brands] Unexpected error:', err)
    return NextResponse.json({ success: false, error: 'Error interno del servidor' }, { status: 500 })
  }
}
