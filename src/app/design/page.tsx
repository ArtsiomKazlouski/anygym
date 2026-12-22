import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import { ActionFormDemo, BusyDemo, ChoicesDemo, SheetDemo } from '@/app/design/demos'
import { EquipmentIcon } from '@/components/equipment-icon'
import { SubmitButton } from '@/components/submit-button'
import {
  AddDisclosure,
  DisclosureRow,
  HintMore,
  MinorDisclosure,
} from '@/components/ui/disclosure'
import { Field, Input, Select } from '@/components/ui/field'
import { ICON_NAMES, Icon } from '@/components/ui/icon'
import { Page, PageHeader, Section } from '@/components/ui/page'
import { SearchInput } from '@/components/ui/search-input'
import { Card, Empty, List, ListLink, Notice, RowText } from '@/components/ui/surface'

export const metadata: Metadata = { title: 'Дизайн-система — anygym' }

/** Классы целиком: Tailwind собирает только то, что написано в коде буквально. */
const COLORS = [
  { name: 'canvas', use: 'фон экрана', swatch: 'bg-canvas' },
  { name: 'surface', use: 'карточки, списки, поля', swatch: 'bg-surface' },
  { name: 'sunken', use: 'плашки, нажатая строка', swatch: 'bg-sunken' },
  { name: 'line', use: 'линия между строками', swatch: 'bg-line' },
  { name: 'line-strong', use: 'рамка поля и кнопки', swatch: 'bg-line-strong' },
  { name: 'ink', use: 'текст', swatch: 'bg-ink' },
  { name: 'muted', use: 'второстепенный текст', swatch: 'bg-muted' },
  { name: 'accent', use: 'действие и текущее', swatch: 'bg-accent' },
  { name: 'accent-soft', use: 'равноправные ответы', swatch: 'bg-accent-soft' },
  { name: 'success', use: 'сделано', swatch: 'bg-success' },
  { name: 'success-soft', use: 'сделанный подход', swatch: 'bg-success-soft' },
  { name: 'warning', use: 'внимание', swatch: 'bg-warning' },
  { name: 'warning-soft', use: 'врезка', swatch: 'bg-warning-soft' },
  { name: 'danger', use: 'боль и удаление', swatch: 'bg-danger' },
  { name: 'danger-soft', use: 'нажатое удаление', swatch: 'bg-danger-soft' },
]

const TEXT = [
  {
    name: 'figure',
    size: 34,
    className: 'text-figure font-semibold tabular-nums',
    text: '32,5',
  },
  { name: 'headline', size: 26, className: 'text-headline font-bold', text: 'Тренировки' },
  { name: 'title', size: 18, className: 'text-title font-semibold', text: 'Новая тренировка' },
  { name: 'control', size: 16, className: 'text-control', text: 'Текст в поле и на кнопке' },
  { name: 'body', size: 15, className: 'text-body', text: 'Основной текст и строки' },
  {
    name: 'caption',
    size: 13,
    className: 'text-caption text-muted',
    text: 'Подпись под строкой',
  },
]

const EQUIPMENT = [
  'barbell',
  'dumbbell',
  'stack',
  'plate_loaded',
  'cable',
  'bodyweight',
] as const

/** Образец с именем компонента — по нему его и просят: «сделай как Notice». */
function Sample({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <p className="text-caption text-muted">{name}</p>
      {children}
    </div>
  )
}

/**
 * Все элементы приложения на одном экране.
 *
 * Собрана из тех же компонентов, что и экраны, поэтому не устаревает: поменялась
 * кнопка — поменялась и здесь. Данные ненастоящие, ничего никуда не пишется.
 * Новый элемент без образца не пройдёт тест design.test.mts.
 */
export default function DesignPage() {
  return (
    <Page>
      <PageHeader
        back={{ href: '/', label: 'Тренировки' }}
        title="Дизайн-система"
        description="Все элементы приложения. Нажимать можно: ничего не записывается."
      />

      <Section title="Цвет">
        <ul className="grid grid-cols-2 gap-3">
          {COLORS.map((c) => (
            <li key={c.name} className="flex items-center gap-3">
              <span
                className={`size-11 shrink-0 rounded-control border border-line-strong ${c.swatch}`}
              />
              <span className="min-w-0">
                <span className="block text-body font-medium">{c.name}</span>
                <span className="block text-caption text-muted">{c.use}</span>
              </span>
            </li>
          ))}
        </ul>
      </Section>

      <Section title="Текст">
        <Card className="flex flex-col gap-4">
          {TEXT.map((t) => (
            <Sample key={t.name} name={`${t.name}, ${t.size}`}>
              <p className={t.className}>{t.text}</p>
            </Sample>
          ))}
        </Card>
      </Section>

      <Section title="Кнопки">
        <Card className="flex flex-col gap-4">
          <Sample name="primary — главная, в форме одна">
            <BusyDemo />
          </Sample>
          <Sample name="secondary — рядом с главной">
            <SubmitButton variant="secondary">Начать новую</SubmitButton>
          </Sample>
          <Sample name="tonal — равноправные ответы">
            <div className="grid grid-cols-3 gap-2">
              <SubmitButton variant="tonal">Легко</SubmitButton>
              <SubmitButton variant="tonal">В точку</SubmitButton>
              <SubmitButton variant="tonal">Предел</SubmitButton>
            </div>
          </Sample>
          <Sample name="ghost и danger, размер sm">
            <div className="flex justify-between">
              <SubmitButton variant="ghost" size="sm">
                <Icon name="up" className="size-4" />
                Выше
              </SubmitButton>
              <SubmitButton variant="danger" size="sm">
                Убрать
              </SubmitButton>
            </div>
          </Sample>
          <Sample name="недоступная">
            <SubmitButton disabled>Добавить</SubmitButton>
          </Sample>
        </Card>
      </Section>

      <Section title="Поля">
        <Card className="flex flex-col gap-4">
          <Sample name="Field + Input">
            <Field label="Название" hint="Подсказка — одной фразой">
              <Input placeholder="Разгибание ног по одной" />
            </Field>
          </Sample>
          <Sample name="Field + Select — короткий список">
            <Field label="Зал">
              <Select>
                <option>Первый зал</option>
                <option>Второй зал</option>
              </Select>
            </Field>
          </Sample>
          <Sample name="figure — вес и повторы">
            <div className="grid grid-cols-2 gap-3">
              <Field label="Вес, кг">
                <Select figure defaultValue="30">
                  <option>28</option>
                  <option>30</option>
                  <option>32</option>
                </Select>
              </Field>
              <Field label="Повторы">
                <Input figure inputMode="numeric" defaultValue="12" />
              </Field>
            </div>
          </Sample>
          <Sample name="ChoiceButton + Sheet — длинный список">
            <SheetDemo />
          </Sample>
          <Sample name="SearchInput">
            <SearchInput aria-label="Поиск" placeholder="Название, мышца, тренажёр" />
          </Sample>
          <Sample name="Choices — вопрос с готовым ответом">
            <ChoicesDemo />
          </Sample>
          <Sample name="ActionForm — нажми «Сохранить», чтобы увидеть ошибку">
            <ActionFormDemo />
          </Sample>
        </Card>
      </Section>

      <Section title="Списки и строки">
        <Sample name="List: ListLink, DisclosureRow, RowText">
          <List>
            <ListLink href="/design" title="Строка-ссылка" subtitle="Подпись" value="12" />
            <DisclosureRow
              summary={<RowText title="Раскрывается на месте" subtitle="DisclosureRow" />}
            >
              <p className="text-body text-muted">Здесь форма правки или подробности.</p>
            </DisclosureRow>
          </List>
        </Sample>
        <Sample name="AddDisclosure — свёрнутая форма">
          <AddDisclosure label="Добавить зал">
            <Field label="Название">
              <Input />
            </Field>
          </AddDisclosure>
        </Sample>
        <Sample name="MinorDisclosure и HintMore — второстепенное внутри карточки">
          <Card className="flex flex-col gap-3">
            <MinorDisclosure label="Было больно">
              <p className="text-body text-muted">Здесь выбор места.</p>
            </MinorDisclosure>
            <HintMore>Длинное объяснение, которое нужно один раз.</HintMore>
          </Card>
        </Sample>
      </Section>

      <Section title="Сообщения">
        <Sample name="Empty — пусто и что делать">
          <Empty>Залов пока нет — заведи первый.</Empty>
        </Sample>
        <Sample name="Notice — нельзя пропустить">
          <Notice>Подходы этой тренировки удалятся насовсем.</Notice>
        </Sample>
      </Section>

      <Section title="Значки">
        <Sample name="Icon — действия">
          <ul className="grid grid-cols-4 gap-2">
            {ICON_NAMES.map((name) => (
              <li
                key={name}
                className="flex flex-col items-center gap-1 rounded-control bg-surface py-3"
              >
                <Icon name={name} />
                <span className="text-caption text-muted">{name}</span>
              </li>
            ))}
          </ul>
        </Sample>
        <Sample name="EquipmentIcon — тренажёр без фото">
          <ul className="grid grid-cols-3 gap-2">
            {EQUIPMENT.map((kind) => (
              <li
                key={kind}
                className="flex flex-col items-center gap-1 rounded-control bg-surface py-3"
              >
                <EquipmentIcon kind={kind} className="size-8" />
                <span className="text-caption text-muted">{kind}</span>
              </li>
            ))}
          </ul>
        </Sample>
      </Section>
    </Page>
  )
}
