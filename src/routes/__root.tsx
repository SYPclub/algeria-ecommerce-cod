import { HeadContent, Scripts, createRootRoute } from '@tanstack/react-router'
import { useEffect } from 'react'
import type { ReactNode } from 'react'
import { StoreError } from '../catalog/layout.js'

import '../styles.css'

const siteName = 'Kanz — Boutique algérienne'
const siteDescription = 'Découvrez la sélection Kanz et commandez en Algérie, avec paiement à la livraison.'

export const Route = createRootRoute({
  head: () => ({
    meta: [
      {
        charSet: 'utf-8',
      },
      {
        name: 'viewport',
        content: 'width=device-width, initial-scale=1',
      },
      {
        title: siteName,
      },
      {
        name: 'description',
        content: siteDescription,
      },
      {
        property: 'og:title',
        content: siteName,
      },
      {
        property: 'og:description',
        content: siteDescription,
      },
      {
        property: 'og:type',
        content: 'website',
      },
      {
        name: 'twitter:card',
        content: 'summary_large_image',
      },
    ],
    links: [
      {
        rel: 'icon',
        type: 'image/svg+xml',
        href: '/favicon.svg',
      },
    ],
  }),
  shellComponent: RootDocument,
  notFoundComponent: () => <StoreError missing />,
})

function RootDocument({ children }: { children: ReactNode }) {
  useEffect(() => {
    if (window.location.pathname.replace(/\/$/, '') !== '/admin' && /(?:^#|&)(?:invite_token|recovery_token|confirmation_token|access_token|error_description)=/.test(window.location.hash)) {
      window.location.replace(`/admin${window.location.hash}`)
    }
  }, [])
  return (
    <html lang="fr">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  )
}
