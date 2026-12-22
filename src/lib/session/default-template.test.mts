import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { defaultTemplateId } from './default-template.ts'

const a = { id: 'a' }
const b = { id: 'b' }
const done = (templateId: string | null, day: string) => ({
  templateId,
  at: new Date(`2026-12-${day}T10:00:00Z`),
})

describe('план в форме новой тренировки', () => {
  it('планы чередуются: стоит тот, что делали раньше', () => {
    assert.equal(defaultTemplateId([a, b], [done('a', '15'), done('b', '17')]), 'a')
    assert.equal(defaultTemplateId([a, b], [done('a', '19'), done('b', '17')]), 'b')
  })

  it('порядок записей о сделанном не важен', () => {
    assert.equal(defaultTemplateId([a, b], [done('b', '17'), done('a', '19')]), 'b')
  })

  it('план, который не делали ни разу, идёт раньше сделанных', () => {
    assert.equal(defaultTemplateId([a, b], [done('a', '15')]), 'b')
  })

  it('ни один не делали — первый в списке', () => {
    assert.equal(defaultTemplateId([a, b], []), 'a')
  })

  it('убранный план и тренировка без плана в очередь не лезут', () => {
    const lastDone = [done('gone', '01'), done(null, '20'), done('a', '19'), done('b', '17')]
    assert.equal(defaultTemplateId([a, b], lastDone), 'b')
  })

  it('планов нет — подставлять нечего', () => {
    assert.equal(defaultTemplateId([], [done('gone', '01')]), undefined)
  })
})
