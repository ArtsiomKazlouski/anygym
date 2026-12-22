import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { InputError, num, oneOf, readForm, str } from './form.ts'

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
    assert.equal(num(form({ step: '2,5' }), 'step', 'Шаг'), 2.5)
    assert.equal(num(form({ step: '-30' }), 'step', 'Шаг'), -30)
  })

  it('пустое число — null, а не ноль', () => {
    assert.equal(num(form({ step: ' ' }), 'step', 'Шаг'), null)
    assert.equal(num(form({ step: '0' }), 'step', 'Шаг'), 0)
  })

  it('не число — ошибка с подписью поля и тем, что введено', () => {
    assert.throws(() => num(form({ step: 'пять' }), 'step', 'Шаг'), /«Шаг».*«пять»/)
  })

  it('число, которое не поместится в базу, — тоже ошибка ввода', () => {
    assert.throws(() => num(form({ step: '100000' }), 'step', 'Шаг'), InputError)
    assert.throws(() => num(form({ step: '-1e9' }), 'step', 'Шаг'), InputError)
    assert.equal(num(form({ step: '99999' }), 'step', 'Шаг'), 99999)
  })

  it('значение не из списка не проходит', () => {
    assert.equal(oneOf(form({ kind: 'ramp' }), 'kind', ['ramp', 'working']), 'ramp')
    assert.equal(oneOf(form({ kind: 'drop table' }), 'kind', ['ramp', 'working']), null)
    assert.equal(oneOf(form({}), 'kind', ['ramp', 'working']), null)
  })
})

describe('разбор формы', () => {
  it('получилось — значение без ошибки', () => {
    assert.deepEqual(
      readForm(form({ name: 'Жим' }), (f) => str(f, 'name')),
      { value: 'Жим' },
    )
  })

  it('ошибка ввода возвращается текстом для человека', () => {
    const result = readForm(form({ step: 'пять' }), (f) => num(f, 'step', 'Шаг'))
    assert.match(result.error ?? '', /Шаг/)
  })

  it('поломка не выдаётся за ошибку ввода', () => {
    const broken = () => {
      throw new TypeError('сломалось')
    }
    assert.throws(() => readForm(form({}), broken), TypeError)
  })
})
