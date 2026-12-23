import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { dayLong, dayTimeShort, time, weekdayLong } from './dates.ts'

describe('время показывается по часам человека, а не сервера', () => {
  it('зимой плюс час к UTC, летом плюс два', () => {
    assert.equal(time(new Date('2026-12-22T18:05:00Z')), '19:05')
    assert.equal(time(new Date('2026-07-22T17:05:00Z')), '19:05')
  })

  it('после полуночи — уже новый день, хотя у сервера ещё вчера', () => {
    assert.equal(dayLong(new Date('2026-12-22T23:30:00Z')), '23 декабря')
    assert.match(dayTimeShort(new Date('2026-12-22T23:30:00Z')), /^23 дек.*00:30$/)
    assert.equal(weekdayLong(new Date('2026-12-22T12:00:00Z')), 'вторник, 22 декабря')
    assert.equal(weekdayLong(new Date('2026-12-22T23:30:00Z')), 'среда, 23 декабря')
  })
})
