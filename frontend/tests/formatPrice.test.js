import test from 'node:test'
import assert from 'node:assert/strict'
import { formatPrice } from '../src/services/formatPrice.js'

test('formats different document prices', () => {
  assert.equal(formatPrice(2, 'USD', 'en-US'), '$2.00')
  assert.equal(formatPrice(7.5, 'USD', 'en-US'), '$7.50')
})

test('uses the document currency', () => {
  assert.equal(formatPrice(12, 'EUR', 'en-US'), '€12.00')
})

test('falls back when the currency is invalid', () => {
  assert.equal(formatPrice(4, 'invalid', 'en-US'), '4.00 invalid')
})
