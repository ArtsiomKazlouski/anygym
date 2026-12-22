import { sql } from 'drizzle-orm'
import { db } from '@/db'

/**
 * Диагностика деплоя: что доехало до рантайма.
 *
 * Отдаёт только факт наличия переменной, никогда значение. Про базу — только
 * отвечает она или нет: адрес открыт всем, а в тексте ошибки драйвера может
 * оказаться часть строки подключения. Сама ошибка — в журнале сервера.
 */
export const dynamic = 'force-dynamic'

const REQUIRED = [
  'DATABASE_URL',
  'AUTH_SECRET',
  'AUTH_GOOGLE_ID',
  'AUTH_GOOGLE_SECRET',
  'ALLOWED_EMAILS',
] as const

export async function GET() {
  const env = Object.fromEntries(
    REQUIRED.map((key) => [key, Boolean(process.env[key]?.trim())]),
  )

  let database = 'ok'
  try {
    await db.execute(sql`select 1`)
  } catch (error) {
    console.error('health: база не отвечает', error)
    database = 'нет ответа, причина в журнале сервера'
  }

  const ok = Object.values(env).every(Boolean) && database === 'ok'
  return Response.json({ ok, env, database }, { status: ok ? 200 : 503 })
}
