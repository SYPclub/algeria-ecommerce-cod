import { local, priceLabel } from './model.js'
import type { Language, OrderDetails, VariantChoice, VariantGroup, VariantSnapshot } from './model.js'

export const maxVariantGroups = 10
export const maxVariantOptions = 30
export const maxSurcharge = 1_000_000

export interface StoredVariants { variants?: VariantGroup[]; colors?: string[]; sizes?: string[] }

export function productVariants({ variants, colors, sizes }: StoredVariants): VariantGroup[] {
  if (variants) return variants
  const legacy = [
    { id: 'legacy-color', name: 'Couleur', nameAr: 'اللون', values: colors },
    { id: 'legacy-size', name: 'Taille', nameAr: 'المقاس', values: sizes },
  ]
  return legacy.flatMap(({ values, ...group }) => values?.length ? [{
    ...group, priced: false, options: values.map((name, index) => ({ id: `legacy-${index}`, name, nameAr: '', surcharge: 0 })),
  }] : [])
}

export function resolveVariants(groups: VariantGroup[], choices: VariantChoice[], requireAll = true) {
  const selected = new Map(choices.map(({ groupId, optionId }) => [groupId, optionId]))
  const variants: VariantSnapshot[] = []
  for (const group of groups) {
    const option = group.options.find((item) => item.id === selected.get(group.id))
    if (!option) continue
    variants.push({ groupId: group.id, optionId: option.id, group: group.name, groupAr: group.nameAr,
      option: option.name, optionAr: option.nameAr, surcharge: group.priced ? option.surcharge : 0 })
  }
  if (variants.length !== choices.length || (requireAll && variants.length !== groups.length)) return null
  return { variants, surcharge: variants.reduce((sum, variant) => sum + variant.surcharge, 0) }
}

export function orderVariantLabels(order: OrderDetails, language: Language) {
  if (!order.variants?.length) return [order.color, order.size].filter(Boolean).map(String)
  return order.variants.map((variant) => {
    const label = `${local(language, variant.group, variant.groupAr)} : ${local(language, variant.option, variant.optionAr)}`
    return variant.surcharge ? `${label} (+${priceLabel(variant.surcharge, language)})` : label
  })
}
