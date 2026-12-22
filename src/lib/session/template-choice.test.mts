import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { recentTemplatesFirst } from './template-choice.ts'

// Так их отдаёт база: по алфавиту.
const templates = ['Грудь', 'План А', 'План Б', 'Спина'].map((id) => ({ id }))
const on = (day: string) => new Date(`2026-12-${day}T10:00:00Z`)
const done = (templateId: string | null, day: string) => ({ templateId, at: on(day) })
const order = (lastDone: ReturnType<typeof done>[]) =>
  recentTemplatesFirst(templates, lastDone).map((t) => t.id)

describe('планы в форме новой тренировки', () => {
  it('последние наверху, ни разу не деланные — в конце по алфавиту', () => {
    assert.deepEqual(order([done('Спина', '03'), done('Грудь', '22')]), [
      'Грудь',
      'Спина',
      'План А',
      'План Б',
    ])
  })

  it('сделал давний — он поднялся наверх', () => {
    assert.deepEqual(order([done('Спина', '24'), done('Грудь', '22')]).slice(0, 2), [
      'Спина',
      'Грудь',
    ])
  })

  it('дата приходит вместе с планом', () => {
    const [first, second] = recentTemplatesFirst(templates, [done('Спина', '03')])
    assert.deepEqual(first, { id: 'Спина', lastDone: on('03') })
    assert.deepEqual(second, { id: 'Грудь', lastDone: null })
  })

  it('убранный план и тренировка без плана ни на что не влияют', () => {
    assert.deepEqual(order([done('убран', '23'), done(null, '24'), done('Спина', '03')]), [
      'Спина',
      'Грудь',
      'План А',
      'План Б',
    ])
  })

  it('тренировок ещё не было — просто алфавит', () => {
    assert.deepEqual(order([]), ['Грудь', 'План А', 'План Б', 'Спина'])
  })
})
