import { index, integer, jsonb, pgTable, text, timestamp, uuid, uniqueIndex } from 'drizzle-orm/pg-core'
import type { CheckoutSettings, Delivery, FunnelInput, OrderDetails, Pixel, ProductInput, Status, Store } from '../src/catalog/model.js'
import type { StoredVariants } from '../src/catalog/variants.js'

export const settings = pgTable('store_settings', {
  key: text().primaryKey(),
  value: jsonb().$type<Store | Delivery | Pixel | CheckoutSettings>().notNull(),
})

export const products = pgTable('products', {
  id: uuid().defaultRandom().primaryKey(),
  slug: text().notNull().unique(),
  data: jsonb().$type<Omit<ProductInput, 'slug' | 'variants'> & StoredVariants>().notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
})

export const funnels = pgTable('funnels', {
  id: uuid().defaultRandom().primaryKey(),
  slug: text().notNull().unique(),
  productId: uuid('product_id').notNull().references(() => products.id, { onDelete: 'cascade' }),
  data: jsonb().$type<Omit<FunnelInput, 'slug' | 'productId'>>().notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
}, (table) => [index('funnel_product_idx').on(table.productId)])

export const orders = pgTable('orders', {
  id: uuid().defaultRandom().primaryKey(),
  requestKey: uuid('request_key').notNull(),
  fingerprint: text().notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  productId: uuid('product_id').notNull(),
  productName: text('product_name').notNull(),
  wilayaName: text('wilaya_name').notNull(),
  communeName: text('commune_name').notNull(),
  details: jsonb().$type<OrderDetails>().notNull(),
  unitPrice: integer('unit_price').notNull(),
  fee: integer().notNull(),
  total: integer().notNull(),
  status: text().$type<Status>().default('new').notNull(),
}, (table) => [
  uniqueIndex('order_request_key_idx').on(table.requestKey),
  index('order_fingerprint_date_idx').on(table.fingerprint, table.createdAt),
  index('order_created_idx').on(table.createdAt),
])
