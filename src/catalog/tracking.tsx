import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import type { Pixel, Product, Receipt } from './model.js'
import { storage } from './browser.js'

type PixelFn = ((...args: unknown[]) => void) & {
  callMethod?: (...args: unknown[]) => void
  push?: PixelFn
  queue?: unknown[][]
  loaded?: boolean
  version?: string
}

declare global { interface Window { fbq?: PixelFn; _fbq?: PixelFn } }
const consentKey = 'kanz-marketing-consent'
const purchaseKey = 'kanz-pixel-orders'
const trackedOrders = new Set<string>()
const initialized = new Set<string>()
const TrackContext = createContext({
  event: (_event: string, _product: Product, _value: number, _quantity?: number) => false,
  purchase: (_receipt: Receipt) => {},
  preferences: () => {},
})
export const useTracking = () => useContext(TrackContext)

function initPixel(id: string) {
  if (!window.fbq) {
    const queue: unknown[][] = []
    const fbq: PixelFn = (...args) => { if (fbq.callMethod) fbq.callMethod(...args); else queue.push(args) }
    fbq.push = fbq
    fbq.loaded = true
    fbq.version = '2.0'
    fbq.queue = queue
    window.fbq = window._fbq = fbq
    const script = document.createElement('script')
    script.async = true
    script.src = 'https://connect.facebook.net/en_US/fbevents.js'
    document.head.append(script)
  }
  window.fbq('consent', 'grant')
  if (!initialized.has(id)) {
    window.fbq('set', 'autoConfig', false, id)
    window.fbq('init', id)
    initialized.add(id)
  }
}

function item(id: string, name: string, value: number, quantity: number) {
  return { content_ids: [id], content_name: name, content_type: 'product', contents: [{ id, quantity }], value, currency: 'DZD' }
}

export function Tracking({ pixel, product, children, tr, preview = false }: {
  pixel: Pixel; product?: Product; children: ReactNode; tr: (fr: string, ar: string) => string; preview?: boolean
}) {
  const [consent, setConsent] = useState<string | null>('loading')
  const [expanded, setExpanded] = useState(false)
  const [ready, setReady] = useState(false)
  const viewed = useRef('')
  const enabled = !preview && pixel.enabled && !!pixel.id

  useEffect(() => { if (enabled) setConsent(storage('local', consentKey)) }, [enabled])
  useEffect(() => {
    if (!enabled || consent !== 'yes' || /(?:^#|&)(?:invite_token|recovery_token|confirmation_token|access_token|error_description)=/.test(location.hash)) { setReady(false); return }
    initPixel(pixel.id)
    setReady(true)
    if (viewed.current === `${pixel.id}:${location.pathname}`) return
    viewed.current = `${pixel.id}:${location.pathname}`
    window.fbq?.('trackSingle', pixel.id, 'PageView')
    if (product) window.fbq?.('trackSingle', pixel.id, 'ViewContent', item(product.id, product.name, product.price, 1))
  }, [consent, enabled, pixel.id, product])

  const context = useMemo(() => ({
    event(event: string, product: Product, value: number, quantity = 1) {
      if (!ready || consent !== 'yes' || !enabled || !window.fbq) return false
      window.fbq('trackSingle', pixel.id, event, item(product.id, product.name, value, quantity))
      return true
    },
    purchase(receipt: Receipt) {
      if (!ready || consent !== 'yes' || !enabled) return
      const key = `${pixel.id}:${receipt.id}`
      const previous = (storage('local', purchaseKey) ?? '').split(',').filter(Boolean)
      if (trackedOrders.has(key) || previous.includes(key)) return
      trackedOrders.add(key)
      storage('local', purchaseKey, [...previous.slice(-99), key].join(','))
      window.fbq?.('trackSingle', pixel.id, 'Purchase', item(receipt.productId, receipt.productName, receipt.total, receipt.quantity), { eventID: receipt.id })
    },
    preferences: () => { if (enabled) setExpanded(true) },
  }), [ready, consent, enabled, pixel.id])

  function choose(value: 'yes' | 'no') {
    if (value === 'no') window.fbq?.('consent', 'revoke')
    storage('local', consentKey, value)
    setConsent(value)
    setExpanded(false)
  }

  return <TrackContext.Provider value={context}>
    {children}
    {enabled && (expanded || consent === null) && <aside className="consent-banner" aria-label={tr('Confidentialité', 'الخصوصية')}>
      <div><b>{tr('Préférences de confidentialité', 'تفضيلات الخصوصية')}</b><p>{tr('Avec votre accord, Meta mesure les visites et les achats. Vous pouvez commander sans accepter.', 'بموافقتك، تقيس ميتا الزيارات والمشتريات. يمكنك الطلب دون الموافقة.')}</p></div>
      <div className="flex flex-wrap gap-2"><button type="button" className="button secondary small" onClick={() => choose('no')}>{tr('Refuser', 'رفض')}</button><button type="button" className="button primary small" onClick={() => choose('yes')}>{tr('Accepter', 'موافقة')}</button></div>
    </aside>}
  </TrackContext.Provider>
}
