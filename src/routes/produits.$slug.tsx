import { createFileRoute, notFound } from '@tanstack/react-router'
import { pageData } from '../catalog/loaders.js'
import { StoreError } from '../catalog/layout.js'
import { ProductPage } from '../catalog/pages.js'
import { local } from '../catalog/model.js'

export const Route = createFileRoute('/produits/$slug')({
  loader: async ({ params }) => {
    const data = await pageData({ data: { type: 'product', slug: params.slug } })
    if (!data) throw notFound()
    return data
  },
  notFoundComponent: () => <StoreError missing />,
  errorComponent: () => <StoreError />,
  head: ({ loaderData }) => {
    if (!loaderData) return {}
    const { product, store } = loaderData
    const title = `${local(store.language, product.name, product.nameAr)} — ${store.name}`
    const description = local(store.language, product.description, product.descriptionAr).slice(0, 155)
    return { meta: [{ title }, { name: 'description', content: description }, { property: 'og:title', content: title }, { property: 'og:description', content: description }] }
  },
  component: ProductRoute,
})

function ProductRoute() {
  const data = Route.useLoaderData()
  return <ProductPage config={data} product={data.product} />
}
