import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { exerciseFrom } from './fields.ts'

const form = (fields: Record<string, string>) => {
  const f = new FormData()
  for (const [k, v] of Object.entries(fields)) f.set(k, v)
  return f
}

const filled = {
  name: 'Жим лёжа',
  muscleGroup: 'chest',
  equipmentTypeId: 'type-1',
  targetReps: '10',
  leadMode: 'kg',
  lead: '60, 80',
}

describe('упражнение из формы', () => {
  it('собирает все поля, включая тип тренажёра', () => {
    assert.deepEqual(exerciseFrom(form(filled)), {
      name: 'Жим лёжа',
      muscleGroup: 'chest',
      equipmentTypeId: 'type-1',
      targetReps: 10,
      leadKg: [60, 80],
      leadPercents: null,
    })
  })

  it('цель не названа — двенадцать', () => {
    assert.equal(exerciseFrom(form({ ...filled, targetReps: '' })).targetReps, 12)
  })

  it('без типа, названия или мышцы не сохраняет', () => {
    assert.throws(() => exerciseFrom(form({ ...filled, equipmentTypeId: '' })), /на чём/)
    assert.throws(() => exerciseFrom(form({ ...filled, name: ' ' })), /название/)
    assert.throws(() => exerciseFrom(form({ ...filled, muscleGroup: 'руки' })), /мышцу/)
  })

  it('ошибку в подводке называет словами', () => {
    assert.throws(() => exerciseFrom(form({ ...filled, lead: '80, 60' })), /расти/)
  })
})
