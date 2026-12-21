import { z } from 'zod'
import { maxSurcharge, maxVariantGroups, maxVariantOptions } from './variants.js'

const variantId = z.string().regex(/^[a-zA-Z0-9-]{1,48}$/)
const names = { name: z.string().trim().min(1).max(48), nameAr: z.string().trim().max(48) }
const option = z.object({ id: variantId, ...names, surcharge: z.number().int().min(0).max(maxSurcharge) })
const uniqueIds = (items: { id: string }[]) => new Set(items.map(({ id }) => id)).size === items.length
const group = z.object({ id: variantId, ...names, priced: z.boolean(), options: z.array(option).min(1).max(maxVariantOptions).refine(uniqueIds) })

export const variantGroups = z.array(group).max(maxVariantGroups).refine(uniqueIds)
export const variantChoices = z.array(z.object({ groupId: variantId, optionId: variantId })).max(maxVariantGroups)
