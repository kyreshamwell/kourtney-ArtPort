import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { formatPieceDate, monthName, parseMonth, parseYear } from '../lib/dates.ts'

describe('lib/dates', () => {
  it('parses valid months 1-12 and rejects invalid input', () => {
    assert.equal(parseMonth(1), 1)
    assert.equal(parseMonth('12'), 12)
    assert.equal(parseMonth('03'), 3)
    assert.equal(parseMonth(''), null)
    assert.equal(parseMonth(null), null)
    assert.equal(parseMonth('0'), null)
    assert.equal(parseMonth('13'), null)
    assert.equal(parseMonth('3abc'), null)
    assert.equal(parseMonth('-2'), null)
  })

  it('parses valid 4-digit years and rejects invalid input', () => {
    assert.equal(parseYear(2026), 2026)
    assert.equal(parseYear('2024'), 2024)
    assert.equal(parseYear(''), null)
    assert.equal(parseYear('2026abc'), null)
    assert.equal(parseYear('99'), null)
    assert.equal(parseYear('0'), null)
    assert.equal(parseYear('2500'), null)
  })

  it('formats month and year combinations cleanly', () => {
    assert.equal(monthName(3), 'March')
    assert.equal(monthName(0), null)
    assert.equal(monthName(13), null)
    assert.equal(formatPieceDate(3, 2026), 'March 2026')
    assert.equal(formatPieceDate(null, 2026), '2026')
    assert.equal(formatPieceDate(11, null), 'November')
    assert.equal(formatPieceDate(null, null), null)
  })
})
