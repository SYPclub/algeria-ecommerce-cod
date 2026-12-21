import { createHash } from 'node:crypto'
import { and, desc, eq, gt, sql } from 'drizzle-orm'
import type { z } from 'zod'
import { getDb } from '../../db/index.js'
import { funnels, orders, products, settings } from '../../db/schema.js'
import { defaultDelivery, feeFor } from '../catalog/model.js'
import type { Delivery, Order, OrderDetails, Receipt } from '../catalog/model.js'
import { orderVariantLabels, productVariants, resolveVariants } from '../catalog/variants.js'
import { communesFor, wilayas } from './catalog.server.js'
import type { orderEdit, orderInput } from './validation.js'

export class RequestError extends Error {
  constructor(readonly status: number, readonly code: string) { super(code) }
}

function locations(details: OrderDetails) {
  const wilaya = wilayas.find((place) => place.code === details.wilaya)
  const commune = communesFor(details.wilaya).find((place) => place.code === details.commune)
  if (!wilaya || !commune) throw new RequestError(422, 'location')
  return { wilayaName: wilaya.fr, communeName: commune.fr }
}

const receiptOf = (row: typeof orders.$inferSelect): Receipt => ({
  id: row.id, productId: row.productId, productName: row.productName, quantity: row.details.quantity, total: row.total,
})

export async function placeOrder(input: z.output<typeof orderInput>) {
  const { productId, funnelId, requestKey, expectedUnitPrice, expectedFee, selections, ...fields } = input
  const details = { ...fields, address: fields.method === 'home' ? fields.address : '' }
  const sortedSelections = [...selections].sort((left, right) => left.groupId.localeCompare(right.groupId))
  const fingerprint = createHash('sha256').update(JSON.stringify([productId, details, sortedSelections])).digest('hex')

  return getDb().transaction(async (transaction) => {
    await transaction.execute(sql`select pg_advisory_xact_lock(hashtextextended(${requestKey}, 0))`)
    const [prior] = await transaction.select().from(orders).where(eq(orders.requestKey, requestKey))
    if (prior) {
      if (prior.fingerprint !== fingerprint) throw new RequestError(409, 'request_used')
      return receiptOf(prior)
    }

    await transaction.execute(sql`select pg_advisory_xact_lock(hashtextextended(${fingerprint}, 1))`)
    const [duplicate] = await transaction.select({ id: orders.id }).from(orders)
      .where(and(eq(orders.fingerprint, fingerprint), gt(orders.createdAt, new Date(Date.now() - 180_000)))).limit(1)
    if (duplicate) throw new RequestError(409, 'duplicate')

    const [product] = await transaction.select().from(products).where(eq(products.id, productId)).for('share')
    if (!product?.data.enabled) throw new RequestError(404, 'unavailable')
    if (funnelId) {
      const [funnel] = await transaction.select().from(funnels).where(eq(funnels.id, funnelId)).for('share')
      if (!funnel?.data.published || funnel.productId !== productId) throw new RequestError(404, 'unavailable')
    }
    const selection = resolveVariants(productVariants(product.data), selections)
    if (!selection) throw new RequestError(422, 'variation')
    const unitPrice = product.data.price + selection.surcharge
    const place = locations(details)
    const [rules] = await transaction.select().from(settings).where(eq(settings.key, 'delivery')).for('share')
    const fee = feeFor((rules?.value ?? defaultDelivery) as Delivery, product.data, details.wilaya, details.method)
    if (fee === null) throw new RequestError(422, 'delivery')
    if (unitPrice !== expectedUnitPrice || fee !== expectedFee) throw new RequestError(409, 'quote_changed')
    const [saved] = await transaction.insert(orders).values({
      requestKey, fingerprint, productId, productName: product.data.name, details: { ...details, variants: selection.variants },
      ...place, unitPrice, fee, total: unitPrice * details.quantity + fee,
    }).returning()
    return receiptOf(saved)
  })
}

function adminOrder(row: typeof orders.$inferSelect): Order {
  const { requestKey: _requestKey, fingerprint: _fingerprint, details, createdAt, ...rest } = row
  return { ...rest, ...details, createdAt: createdAt.toISOString() }
}

export async function readOrders(query: string, offset = 0, all = false) {
  const term = `%${query.toLowerCase().replace(/[\\%_]/g, '\\$&')}%`
  const selection = getDb().select().from(orders).where(query ? sql`
    lower(concat_ws(' ', ${orders.id}::text, ${orders.productName}, ${orders.wilayaName}, ${orders.communeName},
      ${orders.details}->>'name', ${orders.details}->>'phone', ${orders.status})) like ${term}
  ` : undefined).orderBy(desc(orders.createdAt), desc(orders.id)).$dynamic()
  const rows = await (all ? selection : selection.limit(51).offset(offset))
  return { orders: (all ? rows : rows.slice(0, 50)).map(adminOrder), more: !all && rows.length > 50 }
}

export async function updateOrder(id: string, input: z.output<typeof orderEdit>) {
  const { status, ...fields } = input
  const details = { ...fields, address: fields.method === 'home' ? fields.address : '' }
  const place = locations(details)
  return getDb().transaction(async (transaction) => {
    const [order] = await transaction.select().from(orders).where(eq(orders.id, id)).for('update')
    if (!order) throw new RequestError(404, 'not_found')
    let fee = order.fee
    if (order.details.wilaya !== details.wilaya || order.details.method !== details.method) {
      const [rules] = await transaction.select().from(settings).where(eq(settings.key, 'delivery'))
      const [product] = await transaction.select().from(products).where(eq(products.id, order.productId))
      const updated = feeFor((rules?.value ?? defaultDelivery) as Delivery, product?.data ?? { freeShipping: false }, details.wilaya, details.method)
      if (updated === null) throw new RequestError(422, 'delivery')
      fee = updated
    }
    const [saved] = await transaction.update(orders).set({ details: { ...order.details, ...details }, ...place, fee, total: order.unitPrice * details.quantity + fee, status })
      .where(eq(orders.id, id)).returning()
    return adminOrder(saved)
  })
}

export function orderCsv(rows: Order[]) {
  const cell = (value: string | number) => {
    const text = typeof value === 'string' && /^[\s\uFEFF]*[=+@-]|^[\t\r\n]/.test(value) ? `'${value}` : String(value)
    return `"${text.replaceAll('"', '""')}"`
  }
  const columns = ['id', 'createdAt', 'name', 'phone', 'productName', 'quantity', 'wilaya', 'wilayaName', 'commune', 'communeName', 'address', 'method', 'color', 'size', 'unitPrice', 'fee', 'total', 'status', 'variants'] as const
  return `\uFEFF${[columns.join(','), ...rows.map((row) => columns.map((key) => cell(key === 'phone' ? `'${row.phone}` : key === 'variants' ? orderVariantLabels(row, 'fr').join(' · ') : row[key] ?? '')).join(','))].join('\r\n')}`
}
