import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { describe, it } from 'node:test'

/**
 * Правила из docs/architecture.md, которые можно проверить по тексту файлов.
 *
 * Упал — почини код, а не тест: каждое правило появилось после ошибки,
 * которую оно ловит. Меняешь само правило — меняй и документ.
 */

const root = new URL('./', import.meta.url)
const read = (path: string) => readFileSync(new URL(path, root), 'utf8')

const files = readdirSync(root, { recursive: true, encoding: 'utf8' })
  .map((path) => path.replaceAll('\\', '/'))
  .filter((path) => /\.tsx?$/.test(path) && !path.endsWith('.d.ts'))

/** Импорты файла путями от src. typeOnly — из кода исчезнут, связи не создают. */
function importsOf(path: string): { from: string; typeOnly: boolean }[] {
  const pattern = /^(?:import|export)\s+(type\s+)?(?:[^'"]*?\sfrom\s+)?['"]([^'"]+)['"]/gm
  return [...read(path).matchAll(pattern)]
    .filter(([, , from]) => /^[.@]\/|^\.\./.test(from))
    .map(([, type, from]) => ({
      from: from.startsWith('@/')
        ? from.slice(2)
        : new URL(from, new URL(path, root)).href.slice(root.href.length),
      typeOnly: Boolean(type),
    }))
}

const within = (path: string, ...places: string[]) =>
  places.some((place) => path === place || path.startsWith(`${place}/`))

/** Файлы, где правило нарушено, вместе с причиной: пустой список — порядок. */
function offenders(
  where: (path: string) => boolean,
  broken: (path: string, imported: { from: string; typeOnly: boolean }) => boolean,
) {
  return files.filter(where).flatMap((path) =>
    importsOf(path)
      .filter((imported) => broken(path, imported))
      .map((imported) => `${path} -> ${imported.from}`),
  )
}

const actionFiles = files.filter((path) => /^lib\/.*\/actions\.ts$/.test(path))

/** Экспортированные действия: имя и тело до следующего объявления верхнего уровня. */
const actions = actionFiles.flatMap((path) => {
  const text = read(path)
  return [...text.matchAll(/^export async function (\w+)/gm)].map((match) => {
    const rest = text.slice(match.index)
    return { path, name: match[1], body: rest.slice(0, rest.indexOf('\n}\n') + 2) }
  })
})

describe('слои: зависимости идут в одну сторону', () => {
  it('файлы и импорты нашлись', () => {
    assert.ok(files.length > 60)
    assert.ok(actions.length > 25)
    assert.ok(importsOf('lib/session/plan.ts').some((i) => i.from === 'lib/engine'))
    assert.ok(importsOf('auth.ts').some((i) => i.from === 'db/schema' && !i.typeOnly))
  })

  it('движок не знает ни о базе, ни об экранах — только о себе', () => {
    assert.deepEqual(
      offenders(
        (path) => within(path, 'lib/engine'),
        (_, { from }) => !within(from, 'lib/engine'),
      ),
      [],
    )
  })

  it('lib не зависит от экранов и компонентов', () => {
    assert.deepEqual(
      offenders(
        (path) => within(path, 'lib', 'db'),
        (_, { from }) => within(from, 'app', 'components'),
      ),
      [],
    )
  })

  it('компоненты не зависят от страниц и не ходят за данными сами', () => {
    assert.deepEqual(
      offenders(
        (path) => within(path, 'components'),
        (_, { from, typeOnly }) =>
          within(from, 'app') ||
          (!typeOnly && (within(from, 'db', 'auth', 'lib/access') || /queries$/.test(from))),
      ),
      [],
    )
  })

  it('ui не знает о предметной области', () => {
    // Page рисует нижнюю панель — это единственная связь с приложением.
    assert.deepEqual(
      offenders(
        (path) => within(path, 'components/ui'),
        (_, { from }) => !within(from, 'components/ui', 'components/app-nav'),
      ),
      [],
    )
  })
})

describe('данные: одно место для чтения и одно для записи', () => {
  it('к базе обращаются только queries.ts, actions.ts и access.ts', () => {
    const allowed = /^(lib\/access|lib\/.*\/(queries|actions)|auth|db\/index)\.ts$/
    // Диагностика: проверяет саму связь с базой, а не читает данные.
    const health = 'app/api/health/route.ts'
    assert.deepEqual(
      offenders(
        (path) => !allowed.test(path) && path !== health,
        (_, { from, typeOnly }) => !typeOnly && from === 'db',
      ),
      [],
    )
  })

  it('действия живут в actions.ts', () => {
    // Вход и выход — без данных: им проверять некого.
    const free = ['lib/auth-actions.ts', 'app/signin/page.tsx']
    const found = files.filter((path) => /^\s*'use server'$/m.test(read(path)))
    assert.deepEqual(found.filter((path) => !free.includes(path)).sort(), actionFiles.sort())
  })

  for (const { path, name, body } of actions) {
    it(`${name}: спрашивает, кто это, и обновляет экраны`, () => {
      assert.match(body, /^.*\{\n {2}const userId = await requireUser\(\)\n/, path)
      assert.match(body, /\brevalidate\w+\(/, `${path}: экраны останутся старыми`)
    })

    it(`${name}: вызывается хоть с одного экрана`, () => {
      const imported = new RegExp(
        `import \\{[^}]*\\b${name}\\b[^}]*\\} from '@/${path.slice(0, -3)}'`,
      )
      const used = files.some(
        (file) => within(file, 'app', 'components') && imported.test(read(file)),
      )
      assert.ok(used, `${path}: действие никому не нужно`)
    })
  }
})

describe('общее не пишется заново', () => {
  it('вход проверяет access.ts, а не каждая страница сама', () => {
    // Вход и выход — сама работа с Auth.js. Маршрут фото отвечает кодом 401:
    // редирект вместо картинки бессмыслен.
    const allowed = [
      'lib/access.ts',
      'app/equipment/[id]/photo/route.ts',
      'app/signin/page.tsx',
      'lib/auth-actions.ts',
    ]
    assert.deepEqual(
      offenders(
        (path) => !allowed.includes(path) && !within(path, 'app/api'),
        (_, { from }) => from === 'auth',
      ),
      [],
    )
  })

  it('даты форматирует dates.ts: сервер живёт по UTC', () => {
    const found = files.filter((path) => /DateTimeFormat|toLocale\w*String/.test(read(path)))
    assert.deepEqual(found, ['lib/dates.ts'])
  })
})
