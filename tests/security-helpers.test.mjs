import test from 'node:test'
import assert from 'node:assert/strict'
import { escapeHtml, escapeHtmlValues, hasPdfSignature, hasZipSignature, isWithinSizeLimit, normalizeLookupKey } from '../lib/security/input.ts'
import { isAuthorizedLoadTestBypass } from '../lib/security/load-test.ts'

test('escapeHtml neutralizes HTML syntax characters', () => {
  assert.equal(escapeHtml(`<img src=x onerror="alert('x')"> &`), '&lt;img src=x onerror=&quot;alert(&#39;x&#39;)&quot;&gt; &amp;')
})

test('escapeHtmlValues escapes nested user text and rejects unsafe links', () => {
  assert.deepEqual(escapeHtmlValues({
    name: '<b>cliente</b>',
    items: [{ description: 'A&B' }],
    report_url: 'javascript:alert(1)',
    safe_url: 'https://example.test/report?a=1&b=2',
  }), {
    name: '&lt;b&gt;cliente&lt;/b&gt;',
    items: [{ description: 'A&amp;B' }],
    report_url: '',
    safe_url: 'https://example.test/report?a=1&amp;b=2',
  })
})

test('hasPdfSignature finds a PDF marker near the file header only', () => {
  assert.equal(hasPdfSignature(new TextEncoder().encode('%PDF-1.7\nbody')), true)
  assert.equal(hasPdfSignature(new TextEncoder().encode('not a PDF')), false)
  assert.equal(hasPdfSignature(new Uint8Array(1024).fill(0).map((byte, index) => index === 1023 ? 37 : byte)), false)
})

test('hasZipSignature checks the ZIP container magic bytes', () => {
  assert.equal(hasZipSignature(new Uint8Array([0x50, 0x4b, 0x03, 0x04])), true)
  assert.equal(hasZipSignature(new Uint8Array([0x00, 0x00, 0x03, 0x04])), false)
})

test('isWithinSizeLimit rejects negative, non-finite, and oversized files', () => {
  assert.equal(isWithinSizeLimit(0, 10), true)
  assert.equal(isWithinSizeLimit(10, 10), true)
  assert.equal(isWithinSizeLimit(11, 10), false)
  assert.equal(isWithinSizeLimit(-1, 10), false)
  assert.equal(isWithinSizeLimit(Number.NaN, 10), false)
})

test('load-test mail bypass requires a matching 32-character server-side secret', () => {
  const configured = 'a'.repeat(32)
  assert.equal(isAuthorizedLoadTestBypass(null, configured), false)
  assert.equal(isAuthorizedLoadTestBypass('true', undefined), false)
  assert.equal(isAuthorizedLoadTestBypass('wrong', configured), false)
  assert.equal(isAuthorizedLoadTestBypass(configured, configured), true)
})

test('normalizeLookupKey accepts bounded identifiers and rejects wildcard/control input', () => {
  assert.equal(normalizeLookupKey(' fr-123 '), 'FR-123')
  assert.equal(normalizeLookupKey('serial_1'), 'SERIAL_1')
  assert.equal(normalizeLookupKey('%'), null)
  assert.equal(normalizeLookupKey('A'.repeat(101)), null)
})
