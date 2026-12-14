export interface ParsedFr {
  prefix: string
  num: number
  padLength: number
}

/**
 * Extrae el prefijo y el número principal de un FR (ignorando el sufijo "-1" u otro "-N").
 * Ejemplos:
 * - "1050-1" -> { prefix: "", num: 1050, padLength: 4 }
 * - "FR-0042-1" -> { prefix: "FR-", num: 42, padLength: 4 }
 * - "1050" -> { prefix: "", num: 1050, padLength: 4 }
 */
export function parseFrNumber(fr: string): ParsedFr | null {
  const trimmed = fr.trim()
  if (!trimmed) return null

  const match = trimmed.match(/^([A-Za-z-]*?)(\d+)(?:-\d+)?$/)
  if (!match) return null

  const prefix = match[1]
  const digits = match[2]
  const num = parseInt(digits, 10)
  if (!Number.isFinite(num)) return null

  return {
    prefix,
    num,
    padLength: digits.length,
  }
}

/**
 * Dado el mayor FR encontrado, genera el siguiente FR siempre con "-1" al costado.
 */
export function formatNextFr(parsed: ParsedFr): string {
  const nextNum = parsed.num + 1
  const padded = String(nextNum).padStart(parsed.padLength, '0')
  return `${parsed.prefix}${padded}-1`
}

/**
 * Encuentra el FR con el mayor número en una lista y retorna el siguiente con "-1" al costado.
 * Si no hay FRs válidos, retorna "1-1".
 */
export function getNextFrFromList(frList: string[]): string {
  let highest: ParsedFr | null = null

  for (const fr of frList) {
    const parsed = parseFrNumber(fr)
    if (!parsed) continue
    if (!highest || parsed.num > highest.num) {
      highest = parsed
    }
  }

  if (!highest) {
    return '1-1'
  }

  return formatNextFr(highest)
}
