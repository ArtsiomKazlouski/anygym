'use client'

import { useState } from 'react'
import { EquipmentThumb } from '@/components/equipment-icon'
import { SubmitButton } from '@/components/submit-button'
import { ActionForm } from '@/components/action-form'
import { buttonStyles } from '@/components/ui/button'
import { Icon } from '@/components/ui/icon'
import { deletePhoto, savePhoto } from '@/lib/equipment/actions'
import type { equipmentTypes } from '@/db/schema'

const MAX_SIDE = 400
const QUALITY = 0.8

/**
 * Сжатие в браузере перед отправкой.
 *
 * Снимок с телефона — 3-5 МБ. Гнать их на сервер, чтобы сжать там, значит
 * платить трафиком в зале, где связь и так так себе. Узнавание железки
 * требует разрешения уровня превью, не больше.
 *
 * imageOrientation: 'from-image' нужен из-за EXIF: снятое боком фото иначе
 * ляжет повёрнутым.
 */
async function toCompactDataUrl(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height))
  const width = Math.round(bitmap.width * scale)
  const height = Math.round(bitmap.height * scale)

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Не удалось подготовить холст')
  ctx.drawImage(bitmap, 0, 0, width, height)
  bitmap.close()

  const webp = canvas.toDataURL('image/webp', QUALITY)
  // Старые браузеры молча отдают PNG вместо WebP — тогда лучше JPEG.
  return webp.startsWith('data:image/webp') ? webp : canvas.toDataURL('image/jpeg', QUALITY)
}

export function PhotoUpload({
  modelId,
  kind,
  currentUrl,
}: {
  modelId: string
  kind: (typeof equipmentTypes.$inferSelect)['kind']
  currentUrl: string | null
}) {
  const [preview, setPreview] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function onPick(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    if (!file) return
    setError(null)
    setBusy(true)
    try {
      setPreview(await toCompactDataUrl(file))
    } catch {
      setError('Не удалось обработать снимок. Попробуй другое фото.')
      setPreview(null)
    } finally {
      setBusy(false)
    }
  }

  const shown = preview ?? currentUrl
  const sizeKb = preview ? Math.round((preview.length * 0.75) / 1024) : null

  return (
    <div className="flex flex-col gap-3">
      {shown ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={shown} alt="Фото тренажёра" className="w-full rounded-control object-cover" />
      ) : (
        <EquipmentThumb kind={kind} className="h-32 w-full" />
      )}

      <ActionForm action={savePhoto} className="flex flex-col gap-2">
        <input type="hidden" name="modelId" value={modelId} />
        <input type="hidden" name="photo" value={preview ?? ''} />

        <label
          className={
            buttonStyles({ variant: 'secondary' }) +
            ' cursor-pointer has-focus-visible:outline-2 has-focus-visible:outline-accent'
          }
        >
          <Icon name="camera" />
          {busy ? 'Сжимаю…' : shown ? 'Переснять' : 'Сделать снимок'}
          <input
            type="file"
            accept="image/*"
            capture="environment"
            onChange={onPick}
            className="sr-only"
          />
        </label>

        {error && <p className="text-caption text-danger">{error}</p>}

        {preview && (
          <>
            <p className="text-caption text-muted">Готово к отправке, около {sizeKb} КБ.</p>
            <SubmitButton>Сохранить фото</SubmitButton>
          </>
        )}
      </ActionForm>

      {currentUrl && !preview && (
        <form action={deletePhoto} className="text-center">
          <input type="hidden" name="modelId" value={modelId} />
          <SubmitButton variant="danger" size="sm">
            Удалить фото
          </SubmitButton>
        </form>
      )}
    </div>
  )
}
