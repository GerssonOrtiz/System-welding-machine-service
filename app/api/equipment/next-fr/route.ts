import { NextResponse } from 'next/server'
import { requireAuth } from '@/lib/api/auth'
import { getNextFrFromList } from '@/lib/utils/fr'

export async function GET() {
  try {
    const authResult = await requireAuth()
    if (!authResult.ok) return authResult.error
    const { supabase } = authResult.ctx

    const { data, error } = await supabase
      .from('equipment_records')
      .select('fr_number')

    if (error) {
      return NextResponse.json(
        { success: false, error: 'Error al consultar los FR registrados' },
        { status: 500 }
      )
    }

    const frList = (data || [])
      .map((row: { fr_number: string | null }) => row.fr_number)
      .filter((fr): fr is string => typeof fr === 'string' && fr.trim().length > 0)

    const nextFr = getNextFrFromList(frList)

    return NextResponse.json({
      success: true,
      next_fr: nextFr,
    })
  } catch (err) {
    console.error('Error en GET /api/equipment/next-fr:', err)
    return NextResponse.json(
      { success: false, error: 'Error interno al calcular el siguiente FR' },
      { status: 500 }
    )
  }
}
