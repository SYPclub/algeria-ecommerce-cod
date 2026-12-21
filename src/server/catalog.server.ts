import { and, desc, eq, sql } from 'drizzle-orm'
import { getDb } from '../../db/index.js'
import { funnels, products, settings } from '../../db/schema.js'
import { checkoutFromLegacy, defaultCheckout, defaultDelivery, defaultPixel, defaultStore } from '../catalog/model.js'
import type { Delivery, FunnelInput, Pixel, Place, ProductInput, Store } from '../catalog/model.js'
import { productVariants } from '../catalog/variants.js'
import { checkoutInput, legacyCheckoutInput } from './validation.js'
import geography from './geography.json'

type GeoRow = [string, string, string, [string, string, string][]]
const geoRows = geography as GeoRow[]
const communeMap = new Map(geoRows.map(([code, , , children]) => [code, children.map(([code, fr, ar]) => ({ code, fr, ar }))]))
export const wilayas: Place[] = geoRows.map(([code, fr, ar]) => ({ code, fr, ar }))
export const communesFor = (code: string) => communeMap.get(code) ?? []

export function fromProduct(row: typeof products.$inferSelect) {
  const { variants, colors, sizes, ...data } = row.data
  return { ...data, id: row.id, slug: row.slug, variants: productVariants({ variants, colors, sizes }) }
}
export const fromFunnel = (row: typeof funnels.$inferSelect) => ({ ...row.data, id: row.id, slug: row.slug, productId: row.productId })

export async function readSettings() {
  const rows = await getDb().select().from(settings)
  const values = Object.fromEntries(rows.map((row) => [row.key, row.value]))
  const checkout = checkoutInput.safeParse(values.checkout)
  const legacy = checkout.success ? null : legacyCheckoutInput.safeParse(values.checkout)
  return {
    store: (values.store ?? defaultStore) as Store,
    pixel: (values.pixel ?? defaultPixel) as Pixel,
    delivery: (values.delivery ?? defaultDelivery) as Delivery,
    checkout: checkout.success ? checkout.data : legacy?.success ? checkoutFromLegacy(legacy.data) : defaultCheckout,
  }
}

export async function readPublicSettings() {
  const { store, pixel, delivery, checkout } = await readSettings()
  return { store, pixel: pixel.enabled ? pixel : defaultPixel, delivery, checkout, wilayas }
}

export async function listProducts(includeDisabled = false) {
  return (await getDb().select().from(products)
    .where(includeDisabled ? undefined : sql`${products.data}->>'enabled' = 'true'`)
    .orderBy(desc(products.createdAt))).map(fromProduct)
}

export async function getProduct(slug: string) {
  const [row] = await getDb().select().from(products).where(and(eq(products.slug, slug), sql`${products.data}->>'enabled' = 'true'`))
  return row ? fromProduct(row) : null
}

export async function getFunnel(slug: string) {
  const [row] = await getDb().select({ funnel: funnels, product: products }).from(funnels)
    .innerJoin(products, eq(funnels.productId, products.id))
    .where(and(eq(funnels.slug, slug), sql`${funnels.data}->>'published' = 'true'`, sql`${products.data}->>'enabled' = 'true'`))
  return row ? { funnel: fromFunnel(row.funnel), product: fromProduct(row.product) } : null
}

export async function listFunnels() {
  return (await getDb().select().from(funnels).orderBy(desc(funnels.createdAt))).map(fromFunnel)
}

export async function saveProduct(input: ProductInput, id?: string) {
  const db = getDb()
  const { slug, ...data } = input
  const [row] = id
    ? await db.update(products).set({ slug, data }).where(eq(products.id, id)).returning()
    : await db.insert(products).values({ slug, data }).returning()
  return row ? fromProduct(row) : null
}

export async function saveFunnel(input: FunnelInput, id?: string) {
  const db = getDb()
  const { slug, productId, ...data } = input
  const [row] = id
    ? await db.update(funnels).set({ slug, productId, data }).where(eq(funnels.id, id)).returning()
    : await db.insert(funnels).values({ slug, productId, data }).returning()
  return row ? fromFunnel(row) : null
}
