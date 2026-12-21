import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'

export const homeData = createServerFn({ method: 'GET' }).handler(async () => {
  const { listProducts, readPublicSettings } = await import('../server/catalog.server.js')
  const [config, products] = await Promise.all([readPublicSettings(), listProducts()])
  return { ...config, products }
})

export const pageData = createServerFn({ method: 'GET' })
  .validator(z.object({ slug: z.string().max(100), type: z.enum(['product', 'funnel']) }))
  .handler(async ({ data }) => {
    const { getProduct, getFunnel, readPublicSettings } = await import('../server/catalog.server.js')
    const page = data.type === 'funnel' ? await getFunnel(data.slug) : await getProduct(data.slug).then((product) => product ? { product, funnel: null } : null)
    return page ? { ...await readPublicSettings(), ...page } : null
  })

export const thanksData = createServerFn({ method: 'GET' }).handler(async () => {
  const { readPublicSettings } = await import('../server/catalog.server.js')
  return readPublicSettings()
})

export type PublicSettings = Awaited<ReturnType<typeof thanksData>>
