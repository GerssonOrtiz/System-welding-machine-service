import { timingSafeEqual } from 'node:crypto'

export function isAuthorizedLoadTestBypass(requestToken: string | null, configuredToken?: string): boolean {
  if (!requestToken || !configuredToken) return false
  const expected = Buffer.from(configuredToken, 'utf8')
  const supplied = Buffer.from(requestToken, 'utf8')
  if (expected.length < 32 || expected.length !== supplied.length) return false
  return timingSafeEqual(expected, supplied)
}
