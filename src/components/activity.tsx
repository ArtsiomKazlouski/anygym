'use client'

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'

/**
 * Общий индикатор работы: полоса поверх экрана, пока идёт серверное действие,
 * и зелёная вспышка, когда оно закончилось. Не удалось — вспышки нет: зелёный
 * здесь значит «сделано», а что исправить, пишет форма.
 *
 * Почему это живёт в разметке страницы, а не внутри кнопки. Кнопка знает
 * про своё действие через useFormStatus, но она же и перерождается в ответ
 * на него: карточка упражнения пересоздаёт форму после каждого записанного
 * подхода, чтобы поля не остались со старыми значениями. Состояние «готово»
 * внутри кнопки умирало бы ровно в тот момент, когда его надо показать.
 * Поэтому счётчик держится здесь, снаружи, и переживает любые перерисовки.
 */
type Activity = {
  begin: () => () => void
  /** Действие, которое сейчас идёт, не удалось. */
  fail: () => void
}

const ActivityContext = createContext<Activity | null>(null)

export function useActivity(): Activity {
  // Кнопка может оказаться вне провайдера (тест, изолированный рендер) —
  // тогда она просто не сообщает ни о чём.
  return useContext(ActivityContext) ?? NOOP
}

const NOOP: Activity = { begin: () => () => {}, fail: () => {} }

export function ActivityProvider({ children }: { children: ReactNode }) {
  const [busy, setBusy] = useState(0)
  const [done, setDone] = useState(false)
  const previous = useRef(0)
  const failed = useRef(false)

  const begin = useCallback(() => {
    failed.current = false
    setBusy((n) => n + 1)
    let released = false
    return () => {
      if (released) return
      released = true
      setBusy((n) => Math.max(0, n - 1))
    }
  }, [])

  const fail = useCallback(() => {
    failed.current = true
  }, [])

  // Переход «было занято → свободно» и есть момент, когда действие дошло.
  useEffect(() => {
    const wasBusy = previous.current > 0
    previous.current = busy
    if (!wasBusy || busy > 0 || failed.current) return
    setDone(true)
    const timer = setTimeout(() => setDone(false), 900)
    return () => clearTimeout(timer)
  }, [busy])

  const activity = useMemo(() => ({ begin, fail }), [begin, fail])

  return (
    <ActivityContext.Provider value={activity}>
      <ActivityBar busy={busy > 0} done={done} />
      {children}
    </ActivityContext.Provider>
  )
}

/**
 * Полоса в самом верху экрана. Пока запрос идёт — бегущий отрезок, потому что
 * сколько он займёт, никто не знает. Дошёл — полоса на всю ширину и гаснет.
 *
 * Поверх выреза и чёлки: отступ берётся из безопасной зоны, иначе на телефоне
 * полоса прячется под часами.
 */
function ActivityBar({ busy, done }: { busy: boolean; done: boolean }) {
  if (!busy && !done) return null

  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-x-0 z-50 h-1.5 overflow-hidden"
      style={{ top: 'env(safe-area-inset-top, 0px)' }}
    >
      <div
        className={'h-full bg-success ' + (busy ? 'anygym-running' : 'anygym-done w-full')}
      />
    </div>
  )
}
