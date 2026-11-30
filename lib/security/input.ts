const LOOKUP_KEY_PATTERN = /^[A-Z0-9][A-Z0-9 ./_-]*$/

export function escapeHtml(value: unknown): string {
  return String(value ?? '').replace(/[&<>"']/g, (character) => {
    switch (character) {
      case '&': return '&amp;'
      case '<': return '&lt;'
      case '>': return '&gt;'
      case '"': return '&quot;'
      case "'": return '&#39;'
      default: return character
    }
  })
}

export function isWithinSizeLimit(size: number, maxBytes: number): boolean {
  return Number.isSafeInteger(size) && size >= 0 && Number.isSafeInteger(maxBytes) && maxBytes >= 0 && size <= maxBytes
}

export function hasPdfSignature(bytes: Uint8Array): boolean {
  const headerLength = Math.min(bytes.length, 1024)
  const header = new TextDecoder('latin1').decode(bytes.subarray(0, headerLength))
  return header.includes('%PDF-')
}

export function hasZipSignature(bytes: Uint8Array): boolean {
  return bytes.length >= 4 && bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04
}

export function escapeHtmlValues<T>(value: T, key = ''): T {
  if (typeof value === 'string') {
    if (/_?url$/i.test(key)) {
      try {
        if (new URL(value).protocol !== 'https:') return '' as T
      } catch {
        return '' as T
      }
    }
    return escapeHtml(value) as T
  }

  if (Array.isArray(value)) {
    return value.map((item) => escapeHtmlValues(item)) as T
  }

  if (value && typeof value === 'object' && !(value instanceof Date)) {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>).map(([childKey, childValue]) => [
        childKey,
        escapeHtmlValues(childValue, childKey),
      ])
    ) as T
  }

  return value
}

export function normalizeLookupKey(value: string, maxLength = 100): string | null {
  const normalized = value.trim().toUpperCase()
  if (!normalized || normalized.length > maxLength || !LOOKUP_KEY_PATTERN.test(normalized)) return null
  return normalized
}
