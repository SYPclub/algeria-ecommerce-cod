import { z } from 'zod'
import { checkoutElementTypes, choiceStyles, maxCheckoutTexts, requiredCheckoutElements, styledCheckoutElements, mediaPath, normalizePhone, statuses, validMobile, videoSource } from '../catalog/model.js'
import { variantChoices, variantGroups } from '../catalog/variant-schema.js'
import { maxSurcharge, maxVariantGroups } from '../catalog/variants.js'

const text = (max: number) => z.string().trim().max(max)
const maxPrice = 10_000_000
const price = z.number().int().min(0).max(maxPrice)
const logo = z.string().max(100).regex(mediaPath).or(z.literal(''))
export const slug = z.string().trim().min(1).max(100).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
export const identifier = z.uuid()
export const wilayaCode = z.string().regex(/^\d{2}$/)

export const productInput = z.object({
  slug, name: text(140).min(1), nameAr: text(140), description: text(12_000), descriptionAr: text(12_000),
  price: price.min(1), originalPrice: price.nullable(), images: z.array(z.string().regex(mediaPath)).max(16),
  variants: variantGroups, enabled: z.boolean(), freeShipping: z.boolean(),
}).refine((product) => product.originalPrice === null || product.originalPrice > product.price, 'original_price')

const section = z.object({
  id: identifier, type: z.enum(['text', 'image', 'video', 'button', 'code']), title: text(160), text: text(12_000),
  url: text(2048), html: z.string().max(24_000), css: z.string().max(16_000), js: z.string().max(16_000),
  height: z.number().int().min(100).max(4000),
}).refine((item) => item.type !== 'video' || !item.url || !!videoSource(item.url), 'video_url')
  .refine((item) => item.type !== 'image' || !item.url || mediaPath.test(item.url), 'image_url')

export const funnelInput = z.object({
  slug, name: text(140).min(1), nameAr: text(140), productId: identifier, published: z.boolean(),
  header: z.boolean(), footer: z.boolean(), sticky: z.boolean(), sections: z.array(section).max(40),
}).refine((funnel) => new Set(funnel.sections.map((item) => item.id)).size === funnel.sections.length, 'section_ids')

export const storeInput = z.object({
  name: text(80).min(1), logo, color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  phone: text(32).regex(/^[+\d(). -]*$/), whatsapp: text(32).refine((value) => !value || validMobile(value)),
  language: z.enum(['fr', 'ar']),
})
export const pixelInput = z.object({ id: z.string().regex(/^\d{5,25}$/).or(z.literal('')), enabled: z.boolean() })
  .refine((pixel) => !pixel.enabled || !!pixel.id, 'pixel_id')
export const deliveryInput = z.object({
  defaultPrice: price.nullable(), free: z.boolean(), desk: z.boolean(),
  rates: z.record(wilayaCode, z.object({ enabled: z.boolean(), home: price.nullable(), desk: price.nullable() })),
})
export const legacyCheckoutInput = z.object({
  variants: z.enum(choiceStyles), method: z.enum(choiceStyles), quantity: z.boolean(), breakdown: z.boolean(),
})
const checkoutElement = z.object({
  id: z.string().regex(/^[A-Za-z0-9_-]{1,40}$/), type: z.enum(checkoutElementTypes),
  style: z.enum(choiceStyles).optional(), text: z.string().trim().max(300).optional(), textAr: z.string().trim().max(300).optional(),
}).transform(({ id, type, style, text, textAr }) => ({
  id, type,
  ...((styledCheckoutElements as readonly string[]).includes(type) ? { style: style ?? 'buttons' } : {}),
  ...(type === 'text' ? { text: text ?? '', textAr: textAr ?? '' } : {}),
}))
export const checkoutInput = z.object({ layout: z.array(checkoutElement).max(30) }).superRefine(({ layout }, context) => {
  const ids = new Set(layout.map(({ id }) => id))
  const counts = new Map<string, number>()
  for (const { type } of layout) counts.set(type, (counts.get(type) ?? 0) + 1)
  const fail = (message: string) => context.addIssue({ code: 'custom', message, path: ['layout'] })
  if (ids.size !== layout.length) fail('duplicate')
  for (const type of requiredCheckoutElements) if (counts.get(type) !== 1) fail('required')
  for (const [type, count] of counts) if (type !== 'text' && count > 1) fail('duplicate')
  if ((counts.get('text') ?? 0) > maxCheckoutTexts) fail('texts')
  if (layout.some(({ type, text, textAr }) => type === 'text' && !text && !textAr)) fail('text')
})

const detailFields = {
  name: text(100).min(2), phone: text(35).refine(validMobile, 'phone').transform(normalizePhone),
  wilaya: wilayaCode, commune: z.string().regex(/^\d{4}$/), method: z.enum(['home', 'desk']),
  address: text(250), quantity: z.number().int().min(1).max(30),
}

const validAddress = (details: { method: string; address: string }) => details.method !== 'home' || details.address.length >= 4

export const orderInput = z.object({
  ...detailFields, productId: identifier, funnelId: identifier.optional(), requestKey: identifier,
  selections: variantChoices, expectedUnitPrice: z.number().int().min(1).max(maxPrice + maxVariantGroups * maxSurcharge), expectedFee: price,
}).refine(validAddress, 'address')

export const orderEdit = z.object({ ...detailFields, status: z.enum(statuses) }).refine(validAddress, 'address')
