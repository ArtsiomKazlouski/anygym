/**
 * Служебные значки интерфейса.
 *
 * Та же сетка и толщина, что у значков оборудования (equipment-icon): линия,
 * один цвет, скруглённые концы. Библиотеку ради полутора десятков путей
 * не подключаем.
 */
const PATHS = {
  chevron: <path d="m9 5.5 6.5 6.5L9 18.5" />,
  back: <path d="M15 5.5 8.5 12l6.5 6.5" />,
  down: <path d="m5.5 9 6.5 6.5L18.5 9" />,
  plus: <path d="M12 5v14M5 12h14" />,
  check: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  close: <path d="m6.5 6.5 11 11M17.5 6.5l-11 11" />,
  up: <path d="M12 19V5M6 11l6-6 6 6" />,
  lower: <path d="M12 5v14M6 13l6 6 6-6" />,
  search: (
    <>
      <circle cx="11" cy="11" r="6.5" />
      <path d="m16 16 4 4" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="8" />
      <path d="M12 7.5V12l3 2" />
    </>
  ),
  info: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 11.5v4.5" />
      <path d="M12 8v.01" />
    </>
  ),
  trash: (
    <>
      <path d="M4.5 7h15M9.5 7V4.5h5V7" />
      <path d="m6.5 7 .8 12.5h9.4L17.5 7" />
      <path d="M10.3 10.5v5.5M13.7 10.5v5.5" />
    </>
  ),
  camera: (
    <>
      <path d="M4 8h3.5L9 5.5h6L16.5 8H20v11H4z" />
      <circle cx="12" cy="13" r="3.2" />
    </>
  ),
  calendar: (
    <>
      <rect x="4" y="5.5" width="16" height="14" rx="2" />
      <path d="M4 10h16M8.5 3.5v4M15.5 3.5v4" />
      <path d="m9 14.8 2.1 2 3.9-3.8" />
    </>
  ),
  plan: (
    <>
      <rect x="5" y="4.5" width="14" height="16" rx="2" />
      <path d="M9 3.5h6v2.5H9zM8.5 11h7M8.5 15h4.5" />
    </>
  ),
  dumbbell: (
    <>
      <path d="M9 12h6" />
      <rect x="5.5" y="6.5" width="3.5" height="11" rx="1.2" />
      <rect x="15" y="6.5" width="3.5" height="11" rx="1.2" />
      <path d="M3 10v4M21 10v4" />
    </>
  ),
  pin: (
    <>
      <path d="M12 20.5s6.5-5.7 6.5-10.5a6.5 6.5 0 0 0-13 0c0 4.8 6.5 10.5 6.5 10.5z" />
      <circle cx="12" cy="10" r="2.3" />
    </>
  ),
} as const

export type IconName = keyof typeof PATHS

/** Все значки — для страницы /design. */
export const ICON_NAMES = Object.keys(PATHS) as IconName[]

export function Icon({ name, className = '' }: { name: IconName; className?: string }) {
  return (
    // Размер по умолчанию — атрибутами: любой size-* в className его перебьёт,
    // а без него значок не растянется на всю строку.
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      {PATHS[name]}
    </svg>
  )
}
