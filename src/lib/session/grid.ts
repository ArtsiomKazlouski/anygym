import type { WeightGrid } from '@/lib/engine'
import type { gymEquipment } from '@/db/schema'
import type { ModelCard } from '@/lib/equipment/columns'

type Instance = typeof gymEquipment.$inferSelect

/**
 * Сетка весов для конкретной железки в конкретном зале.
 *
 * Модель задаёт значения по умолчанию, экземпляр в зале их переопределяет:
 * один и тот же модельный ряд бывает со стеком в фунтах, а гантельный ряд
 * у каждого зала свой.
 */
export function resolveGrid(
  model: Omit<ModelCard, 'hasPhoto'>,
  instance?: Instance | null,
): WeightGrid {
  return {
    units: instance?.unitsOverride ?? model.units,
    step: instance?.stepOverride ?? model.step,
    rampStep: instance?.rampStepOverride ?? model.rampStep,
    min: instance?.minOverride ?? model.minWeight,
    max: instance?.maxOverride ?? model.maxWeight,
    ladder: instance?.ladderOverride ?? model.ladder,
    barWeight: model.barWeight,
  }
}
