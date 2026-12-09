// lib/validations/equipment.schema.ts
import { z } from 'zod'

export const singleEquipmentItemSchema = z.object({
  fr_number: z.string()
    .min(1, { message: 'El número de FR es obligatorio' })
    .max(50, { message: 'El FR no puede exceder los 50 caracteres' }),
  service_type: z.enum(['GARANTIA_CABELAB', 'GARANTIA_ESAB', 'REVISION_GENERAL']),
  brand: z.string().optional().nullable(),
  model: z.string().optional().nullable(),
  serial_number: z.string().optional().nullable(),
  client_report: z.string().optional().nullable(),
  accessories: z.string().optional().nullable(),
  condition_in: z.string().optional().nullable(),
  additional_observations: z.string().optional().nullable(),
  priority_level: z.number().int().min(0).max(3).default(0),
  report_url: z.string().url({ message: 'El enlace del informe debe ser una URL válida' }).optional().nullable().or(z.literal('')),
})

export const createEquipmentSchema = z.object({
  fr_number: z.string()
    .min(1, { message: 'El número de FR es obligatorio' })
    .max(50, { message: 'El FR no puede exceder los 50 caracteres' }),
  client_name: z.string().min(2, { message: 'El nombre del cliente es obligatorio' }),
  client_document: z.string().max(20, { message: 'El RUC o DNI no puede exceder los 20 caracteres' }).optional().nullable(),
  client_email: z.string().email({ message: 'El correo del cliente no es válido' }).optional().nullable().or(z.literal('')),
  client_phone: z.string().max(30, { message: 'El número de celular no puede exceder los 30 caracteres' }).optional().nullable(),
  service_type: z.enum(['GARANTIA_CABELAB', 'GARANTIA_ESAB', 'REVISION_GENERAL']),
  brand: z.string().optional().nullable(),
  model: z.string().optional().nullable(),
  serial_number: z.string().optional().nullable(),
  client_report: z.string().optional().nullable(),
  accessories: z.string().optional().nullable(),
  condition_in: z.string().optional().nullable(),
  additional_observations: z.string().optional().nullable(),
  priority_level: z.number().int().min(0).max(3).default(0),
  report_url: z.string().url({ message: 'El enlace del informe debe ser una URL válida' }).optional().nullable().or(z.literal('')),
})

export const createBatchEquipmentSchema = z.object({
  client_name: z.string().min(2, { message: 'El nombre del cliente es obligatorio' }),
  client_document: z.string().max(20, { message: 'El RUC o DNI no puede exceder los 20 caracteres' }).optional().nullable(),
  client_email: z.string().email({ message: 'El correo del cliente no es válido' }).optional().nullable().or(z.literal('')),
  client_phone: z.string().max(30, { message: 'El número de celular no puede exceder los 30 caracteres' }).optional().nullable(),
  equipments: z.array(singleEquipmentItemSchema).min(1, { message: 'Debe ingresar al menos un equipo' }),
})

export type SingleEquipmentItemInput = z.infer<typeof singleEquipmentItemSchema>
export type CreateBatchEquipmentInput = z.infer<typeof createBatchEquipmentSchema>

export const updateStatusSchema = z.object({
  new_status_id: z.number().int({ message: 'ID de estado inválido' }),
  assigned_technician_ids: z.array(z.number()).optional(),
  notes: z.string().optional().nullable(),
  report_number: z.string().optional().nullable(),
  report_url: z.string().url({ message: 'El enlace del informe debe ser una URL válida' }).optional().nullable().or(z.literal('')),
})

export const forceStatusSchema = z.object({
  new_status_id: z.number().int({ message: 'ID de estado inválido' }),
  override_reason: z.string().min(5, { message: 'El motivo del override debe tener al menos 5 caracteres' }),
  /** Si es true, se enviará una notificación interna por correo del cambio forzado */
  notify_by_email: z.boolean().default(false),
})

// ─── Schemas para los payloads de correo por evento ───────────────────────────

export const informeODPSchema = z.object({
  new_status_id: z.number().int(),
  assigned_technician_ids: z.array(z.number()).optional(),
  notes: z.string().optional().nullable(),
  // Campos del correo
  diagnostico: z.string().min(1, { message: 'El diagnóstico es obligatorio' }),
  // pdf_buffer se procesa aparte desde FormData, no va en este schema
})

export const aprobacionVentasSchema = z.object({
  new_status_id: z.number().int(),
  notes: z.string().optional().nullable(),
  // Campos del correo y gestión de repuestos / servicios
  items: z.array(z.object({
    codigo: z.string().optional().default(''),
    descripcion: z.string().min(1),
    cantidad: z.string().min(1),
    precio: z.string().optional().default(''),
    fecha_llegada: z.string().optional().default(''),
    tipo: z.enum(['REPUESTO', 'SERVICIO']).optional().default('REPUESTO'),
  })).min(1, { message: 'Debe agregar al menos un ítem' }),
  observaciones: z.string().optional().default(''),
})

export const entregaLogisticaSchema = z.object({
  new_status_id: z.number().int(),
  notes: z.string().optional().nullable(),
  // Campos del correo
  items: z.array(z.object({
    codigo: z.string().optional().default(''),
    descripcion: z.string().min(1),
    cantidad: z.string().min(1),
    nota: z.string().optional().default(''),
  })).min(1, { message: 'Debe agregar al menos un repuesto' }),
  observaciones: z.string().optional().default(''),
})

export const solicitudRepuestosSchema = z.object({
  new_status_id: z.number().int(),
  notes: z.string().optional().nullable(),
  assigned_technician_ids: z.array(z.number()).optional(),
  // Campos del correo
  items: z.array(z.object({
    codigo: z.string().optional().default(''),
    descripcion: z.string().min(1, { message: 'La descripción es obligatoria' }),
    cantidad: z.string().min(1, { message: 'La cantidad es obligatoria' }),
    nota: z.string().optional().default(''),
  })).min(1, { message: 'Debe agregar al menos un repuesto o componente solicitado' }),
  observaciones: z.string().optional().default(''),
})

export const culminadoODPSchema = z.object({
  new_status_id: z.number().int(),
  notes: z.string().optional().nullable(),
  // Campos de documentos opcionales — se acepta string vacío, undefined o null
  // Zod v4: preprocess limpia strings vacíos antes de la validación de URL
  service_report_url: z.preprocess(
    v => (typeof v === 'string' && v.trim() === '' ? null : v),
    z.string().url({ message: 'El enlace del informe debe ser una URL válida' }).nullable().optional()
  ),
  vrd_certificate_url: z.preprocess(
    v => (typeof v === 'string' && v.trim() === '' ? null : v),
    z.string().url({ message: 'El enlace del certificado VRD debe ser una URL válida' }).nullable().optional()
  ),
  // Campos del correo
  observaciones: z.string().optional().default(''),
})

export const coordinacionClienteSchema = z.object({
  new_status_id: z.number().int(),
  notes: z.string().optional().nullable(),
  send_email: z.boolean().optional().default(false),
  email_body: z.string().optional().default(''),
})

export type CreateEquipmentInput = z.infer<typeof createEquipmentSchema>
export type UpdateStatusInput = z.infer<typeof updateStatusSchema>
export type ForceStatusInput = z.infer<typeof forceStatusSchema>
export type InformeODPInput = z.infer<typeof informeODPSchema>
export type AprobacionVentasInput = z.infer<typeof aprobacionVentasSchema>
export type EntregaLogisticaInput = z.infer<typeof entregaLogisticaSchema>
export type SolicitudRepuestosInput = z.infer<typeof solicitudRepuestosSchema>
export type CulminadoODPInput = z.infer<typeof culminadoODPSchema>
export type CoordinacionClienteInput = z.infer<typeof coordinacionClienteSchema>