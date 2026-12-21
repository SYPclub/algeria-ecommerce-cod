import { createFileRoute, notFound } from '@tanstack/react-router'
import { pageData } from '../catalog/loaders.js'
import { StoreError } from '../catalog/layout.js'
import { FunnelPage } from '../catalog/pages.js'
import { local } from '../catalog/model.js'

export const Route = createFileRoute('/offres/$slug')({
  loader: async ({ params }) => {
    const data = await pageData({ data: { type: 'funnel', slug: params.slug } })
    if (!data?.funnel) throw notFound()
    return { ...data, funnel: data.funnel }
  },
  notFoundComponent: () => <StoreError missing />,
  errorComponent: () => <StoreError />,
  head: ({ loaderData }) => {
    if (!loaderData) return {}
    const { funnel, product, store } = loaderData
    const title = `${local(store.language, funnel.name, funnel.nameAr)} — ${store.name}`
    const description = local(store.language, product.description, product.descriptionAr).slice(0, 155)
    return { meta: [{ title }, { name: 'description', content: description }, { property: 'og:title', content: title }, { property: 'og:description', content: description }] }
  },
  component: FunnelRoute,
})

function FunnelRoute() {
  const data = Route.useLoaderData()
  return <FunnelPage config={data} product={data.product} funnel={data.funnel} />
}
