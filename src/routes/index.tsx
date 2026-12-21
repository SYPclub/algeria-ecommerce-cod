import { createFileRoute } from '@tanstack/react-router'
import { homeData } from '../catalog/loaders.js'
import { HomePage } from '../catalog/pages.js'
import { StoreError } from '../catalog/layout.js'

export const Route = createFileRoute('/')({
  loader: () => homeData(),
  errorComponent: () => <StoreError />,
  component: Home,
  head: ({ loaderData }) => loaderData ? { meta: [{ title: `${loaderData.store.name} — Boutique algérienne` }] } : {},
})

function Home() {
  return <HomePage data={Route.useLoaderData()} />
}
