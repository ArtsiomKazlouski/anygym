import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { defaultGymId } from './default-gym.ts'

const alpha = { id: 'alpha' }
const omega = { id: 'omega' }
const at = (gymId: string) => ({ gymId })

describe('зал в форме новой тренировки', () => {
  it('зал последней тренировки, а не первый по алфавиту', () => {
    assert.equal(defaultGymId([alpha, omega], [at('omega'), at('alpha')]), 'omega')
  })

  it('сходил в другой зал — подставлен уже он', () => {
    assert.equal(defaultGymId([alpha, omega], [at('alpha'), at('omega')]), 'alpha')
  })

  it('последний зал убран — берём зал предыдущей тренировки', () => {
    assert.equal(defaultGymId([alpha, omega], [at('gone'), at('omega')]), 'omega')
  })

  it('тренировок ещё не было — первый в списке', () => {
    assert.equal(defaultGymId([alpha, omega], []), 'alpha')
  })

  it('все прошлые залы убраны — первый в списке', () => {
    assert.equal(defaultGymId([alpha, omega], [at('gone')]), 'alpha')
  })

  it('залов нет — подставлять нечего', () => {
    assert.equal(defaultGymId([], [at('gone')]), undefined)
  })
})
