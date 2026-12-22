import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { rangeFromTarget } from './target.ts'

describe('диапазон из целевых повторов', () => {
  it('цель становится верхом диапазона', () => {
    assert.deepEqual(rangeFromTarget(15), { repMin: 13, repMax: 15 })
  })

  it('на низких повторах не уходит в ноль', () => {
    assert.deepEqual(rangeFromTarget(2), { repMin: 1, repMax: 2 })
    assert.deepEqual(rangeFromTarget(1), { repMin: 1, repMax: 1 })
  })

  it('жим на шесть даёт осмысленный запас', () => {
    assert.deepEqual(rangeFromTarget(6), { repMin: 4, repMax: 6 })
  })
})
