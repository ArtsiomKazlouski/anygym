import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { matchesQuery } from './search.ts'

const catalog = [
  'Жим лёжа Штанга',
  'Жим 45° Гантели',
  'Тяга Гантели',
  'Тяга блока Верхний блок',
]
const find = (query: string) => catalog.filter((text) => matchesQuery(text, query))

describe('поиск упражнения', () => {
  it('«е» находит «ё»', () => {
    assert.deepEqual(find('лежа'), ['Жим лёжа Штанга'])
  })

  it('и «ё» находит «е»', () => {
    assert.equal(matchesQuery('Жим лежа', 'лёжа'), true)
  })

  it('слова из названия и тренажёра в любом порядке', () => {
    assert.deepEqual(find('гантел жим'), ['Жим 45° Гантели'])
  })

  it('мышца из подписи под названием', () => {
    const rows = ['Жим лёжа Грудь · Штанга', 'Сведение Грудь · Бабочка', 'Тяга Спина · Гантели']
    const found = (query: string) => rows.filter((text) => matchesQuery(text, query))
    assert.deepEqual(found('грудь'), rows.slice(0, 2))
    assert.deepEqual(found('грудь штанга'), rows.slice(0, 1))
  })

  it('регистр не важен', () => {
    assert.deepEqual(find('ШТАНГА'), ['Жим лёжа Штанга'])
  })

  it('пустой запрос и пробелы показывают всё', () => {
    assert.deepEqual(find(''), catalog)
    assert.deepEqual(find('  '), catalog)
  })

  it('пробел после слова ничего не прячет', () => {
    assert.deepEqual(find(' блок '), ['Тяга блока Верхний блок'])
  })

  it('одно слово не подошло — строки нет', () => {
    assert.deepEqual(find('жим блок'), [])
  })
})
