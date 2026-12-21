import { randomUUID } from 'node:crypto'
import { getStore } from '@netlify/blobs'
import { getUser } from '@netlify/identity'
import { eq } from 'drizzle-orm'
import type { z } from 'zod'
import { getDb } from '../../db/index.js'
import { funnels, products, settings } from '../../db/schema.js'
import { mediaPath } from '../catalog/model.js'
import { communesFor, listFunnels, listProducts, readSettings, saveFunnel, saveProduct, wilayas } from './catalog.server.js'
import { orderCsv, placeOrder, readOrders, RequestError, updateOrder } from './orders.server.js'
import { checkoutInput, deliveryInput, funnelInput, identifier, orderEdit, orderInput, pixelInput, productInput, storeInput, wilayaCode } from './validation.js'

const privateHeaders = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' }
const json = (data: unknown, status = 200) => Response.json(data, { status, headers: privateHeaders })

function validate<Shape extends z.ZodType>(shape: Shape, input: unknown): z.output<Shape> {
  const parsed = shape.safeParse(input)
  if (!parsed.success) {
    const issue = parsed.error.issues[0]
    const code = issue?.code === 'custom' ? issue.message : issue?.path.length ? `field_${String(issue.path[0])}` : 'invalid'
    throw new RequestError(422, code)
  }
  return parsed.data
}

async function requireAdmin() {
  const user = await getUser()
  if (!user) throw new RequestError(401, 'sign_in')
  if (!user.roles?.includes('admin')) throw new RequestError(403, 'admin_role')
  return user
}

async function readBody(request: Request) {
  if (!request.headers.get('content-type')?.startsWith('application/json')) throw new RequestError(415, 'invalid')
  if (Number(request.headers.get('content-length')) > 1_500_000) throw new RequestError(413, 'too_large')
  const body = await request.text()
  if (body.length > 1_500_000) throw new RequestError(413, 'too_large')
  try { return JSON.parse(body) as unknown } catch { throw new RequestError(400, 'invalid') }
}

const mime: Record<string, string> = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' }
const imageTypes = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' } as const
const maxImageBytes = 4_000_000

function validImage(bytes: Uint8Array, extension: string) {
  if (extension === 'jpg') return bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255
  if (extension === 'png') return [137, 80, 78, 71, 13, 10, 26, 10].every((value, index) => bytes[index] === value)
  const header = new TextDecoder().decode(bytes.subarray(0, 12))
  return header.startsWith('RIFF') && header.endsWith('WEBP')
}

async function upload(request: Request) {
  const type = request.headers.get('content-type') ?? ''
  const extension = imageTypes[type as keyof typeof imageTypes]
  if (!Object.hasOwn(imageTypes, type) || !extension) throw new RequestError(415, 'image_type')
  if (Number(request.headers.get('content-length')) > maxImageBytes) throw new RequestError(413, 'image_size')
  const image = await request.arrayBuffer()
  if (!image.byteLength || image.byteLength > maxImageBytes) throw new RequestError(413, 'image_size')
  if (!validImage(new Uint8Array(image), extension)) throw new RequestError(415, 'image_type')
  const key = `${randomUUID()}.${extension}`
  await getStore('store-media').set(key, image)
  return json({ url: `/api/media/${key}` }, 201)
}

async function media(pathname: string, key: string) {
  if (!mediaPath.test(pathname)) throw new RequestError(404, 'not_found')
  const value = await getStore({ name: 'store-media', consistency: 'strong' }).get(key, { type: 'stream' })
  if (!value) throw new RequestError(404, 'not_found')
  return new Response(value, { headers: {
    'Content-Type': mime[key.split('.').pop() ?? ''],
    'Cache-Control': 'public, max-age=31536000, immutable',
    'Netlify-CDN-Cache-Control': 'public, durable, s-maxage=86400',
    'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'; sandbox",
    'X-Content-Type-Options': 'nosniff',
  } })
}

async function adminApi(request: Request, url: URL, resource: string, target?: string) {
  const user = await requireAdmin()
  const method = request.method
  if (resource === 'session' && method === 'GET') return json({ email: user.email })
  if (resource === 'upload' && method === 'POST') return upload(request)
  if (resource === 'settings' && method === 'GET' && !target) return json({ ...await readSettings(), wilayas })
  if (resource === 'settings' && method === 'PUT') {
    const input = await readBody(request)
    const value = target === 'store' ? validate(storeInput, input) : target === 'pixel' ? validate(pixelInput, input) : target === 'delivery' ? validate(deliveryInput, input) : target === 'checkout' ? validate(checkoutInput, input) : null
    if (!target || !value) throw new RequestError(404, 'not_found')
    if ('rates' in value && Object.keys(value.rates).some((code) => !wilayas.some((place) => place.code === code))) throw new RequestError(422, 'location')
    await getDb().insert(settings).values({ key: target, value }).onConflictDoUpdate({ target: settings.key, set: { value } })
    return json(value)
  }

  if (resource === 'products' || resource === 'funnels') {
    if (method === 'GET' && !target) return json(resource === 'products' ? await listProducts(true) : await listFunnels())
    if ((method === 'POST' && !target) || (method === 'PUT' && target)) {
      const id = target ? validate(identifier, target) : undefined
      const input = await readBody(request)
      const result = resource === 'products' ? await saveProduct(validate(productInput, input), id) : await saveFunnel(validate(funnelInput, input), id)
      if (!result) throw new RequestError(404, 'not_found')
      return json(result, method === 'POST' ? 201 : 200)
    }
    if (method === 'DELETE' && target) {
      const id = validate(identifier, target)
      if (resource === 'products') await getDb().delete(products).where(eq(products.id, id))
      else await getDb().delete(funnels).where(eq(funnels.id, id))
      return json({ ok: true })
    }
  }

  if (resource === 'orders' && method === 'GET') {
    const query = (url.searchParams.get('q') ?? '').trim().slice(0, 120)
    if (target === 'export') {
      const { orders } = await readOrders(query, 0, true)
      return new Response(orderCsv(orders), { headers: {
        ...privateHeaders, 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="kanz-commandes.csv"',
      } })
    }
    if (!target) {
      const page = Number(url.searchParams.get('page') ?? '0')
      return json(await readOrders(query, Number.isSafeInteger(page) && page >= 0 ? Math.min(page, 100_000) * 50 : 0))
    }
  }
  if (resource === 'orders' && method === 'PUT' && target) return json(await updateOrder(validate(identifier, target), validate(orderEdit, await readBody(request))))
  throw new RequestError(404, 'not_found')
}

export async function handleApi({ request }: { request: Request }) {
  try {
    const url = new URL(request.url)
    const method = request.method
    const [, root, resource, target, ...tail] = url.pathname.replace(/\/$/, '').split('/')
    if (root !== 'api' || tail.length > 1) throw new RequestError(404, 'not_found')
    if (method !== 'GET') {
      const origin = request.headers.get('origin')
      const fetchSite = request.headers.get('sec-fetch-site')
      if ((origin && origin !== url.origin) || (fetchSite && fetchSite !== 'same-origin')) throw new RequestError(403, 'origin')
    }
    if (resource === 'media' && target && !tail.length && method === 'GET') return await media(url.pathname, target)
    if (resource === 'communes' && target && !tail.length && method === 'GET') return json(communesFor(validate(wilayaCode, target)))
    if (resource === 'order' && !target && method === 'POST') return json(await placeOrder(validate(orderInput, await readBody(request))), 201)
    if (resource === 'admin' && target) return await adminApi(request, url, target, tail[0])
    throw new RequestError(404, 'not_found')
  } catch (error) {
    if (error instanceof RequestError) return json({ code: error.code }, error.status)
    let cause: unknown = error
    for (let depth = 0; depth < 4 && cause && typeof cause === 'object'; depth++) {
      if ('code' in cause && cause.code === '23505') return json({ code: 'slug_taken' }, 409)
      if ('code' in cause && cause.code === '23503') return json({ code: 'product_missing' }, 422)
      cause = 'cause' in cause ? cause.cause : null
    }
    console.error('Store API: unexpected request failure')
    return json({ code: 'server' }, 500)
  }
}
