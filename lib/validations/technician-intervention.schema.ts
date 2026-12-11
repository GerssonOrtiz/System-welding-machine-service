import { z } from 'zod'

export const interventionStageSchema = z.enum(['DIAGNOSTICO', 'SERVICIO'])

export const technicianStatsQuerySchema = z.object({
  startDate: z.string().datetime({ offset: true }).optional(),
  endDate: z.string().datetime({ offset: true }).optional(),
  stage: interventionStageSchema.optional(),
  technicianId: z.coerce.number().int().positive().optional(),
})

export const evaluateInterventionSchema = z.object({
  quality_score: z.number().int().min(1).max(5).optional(),
  supervisor_notes: z.string().trim().max(2000).nullable().optional(),
  rework_required: z.boolean().optional(),
  rework_reason: z.string().trim().max(1000).nullable().optional(),
  parts_accuracy_ok: z.boolean().nullable().optional(),
  complexity_level: z.number().int().min(1).max(3).nullable().optional(),
})

export type EvaluateInterventionInput = z.infer<typeof evaluateInterventionSchema>
