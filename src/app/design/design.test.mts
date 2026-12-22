import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { describe, it } from 'node:test'

const root = new URL('../../../', import.meta.url)
const read = (path: string) => readFileSync(new URL(path, root), 'utf8')

const components = readdirSync(new URL('src/components/ui/', root))
  .filter((file) => file.endsWith('.tsx'))
  .flatMap((file) => [
    ...read(`src/components/ui/${file}`).matchAll(/^export function ([A-Z]\w*)/gm),
  ])
  .map((match) => match[1])

/** Чтобы новый элемент не остался известен только тому экрану, где появился. */
describe('дизайн-система не отстаёт от компонентов', () => {
  const page = read('src/app/design/page.tsx') + read('src/app/design/demos.tsx')
  const doc = read('docs/design-system.md')

  it('компоненты нашлись', () => {
    assert.ok(components.length > 10)
  })

  for (const name of components) {
    it(`${name}: есть образец на /design и строка в docs/design-system.md`, () => {
      assert.match(page, new RegExp(`<${name}\\b`))
      assert.ok(doc.includes(`\`${name}\``))
    })
  }
})
