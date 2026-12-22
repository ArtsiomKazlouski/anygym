import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { num, oneOf, str } from './form.ts'

const form = (fields: Record<string, string>) => {
  const f = new FormData()
  for (const [k, v] of Object.entries(fields)) f.set(k, v)
  return f
}

describe('поля формы', () => {
  it('строка без пробелов по краям, отсутствующая — пустая', () => {
    assert.equal(str(form({ name: ' Жим ' }), 'name'), 'Жим')
    assert.equal(str(form({}), 'name'), '')
  })

  it('число с запятой читается как с точкой: русская клавиатура ставит запятую', () => {
    assert.equal(num(form({ step: '2,5' }), 'step'), 2.5)
    assert.equal(num(form({ step: '-30' }), 'step'), -30)
  })

  it('пустое число — null, а не ноль', () => {
    assert.equal(num(form({ step: ' ' }), 'step'), null)
    assert.equal(num(form({ step: '0' }), 'step'), 0)
  })

  it('не число — ошибка с именем поля', () => {
    assert.throws(() => num(form({ step: 'пять' }), 'step'), /step/)
  })

  it('значение не из списка не проходит', () => {
    assert.equal(oneOf(form({ kind: 'ramp' }), 'kind', ['ramp', 'working']), 'ramp')
    assert.equal(oneOf(form({ kind: 'drop table' }), 'kind', ['ramp', 'working']), null)
    assert.equal(oneOf(form({}), 'kind', ['ramp', 'working']), null)
  })
})
