import { ArrowLeft, ArrowRight, Box, Check, ChevronDown, Globe2, PackageCheck, Truck, Wallet } from 'lucide-react'
import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import type { Language, Product } from './model.js'
import { defaultPixel, defaultStore, local, normalizePhone, priceLabel } from './model.js'
import type { PublicSettings } from './loaders.js'
import { Tracking, useTracking } from './tracking.js'
import { storage } from './browser.js'

const Locale = createContext({ language: 'fr' as Language, tr: (fr: string, _ar: string) => fr, money: (price: number) => priceLabel(price, 'fr') })
export const useLocale = () => useContext(Locale)

export function Brand({ name = defaultStore.name, logo = '', home = true }: { name?: string; logo?: string; home?: boolean }) {
  const children = <><span className="brand-mark">{logo ? <img src={logo} alt="" /> : <Box size={23} strokeWidth={1.9} />}</span><span>{name}</span></>
  return home ? <a href="/" className="brand" aria-label={name}>{children}</a> : <span className="brand">{children}</span>
}

export function DirectionArrow({ size = 17 }: { size?: number }) {
  return useLocale().language === 'ar' ? <ArrowLeft size={size} /> : <ArrowRight size={size} />
}

function StoreFooter({ config }: { config: Pick<PublicSettings, 'store' | 'pixel'> }) {
  const { tr } = useLocale()
  const tracking = useTracking()
  const { store, pixel } = config
  return <footer className="store-footer"><div className="wrap footer-inner">
    <div><Brand name={store.name} logo={store.logo} /><p>{tr('La boutique du quotidien, en Algérie.', 'متجر الحياة اليومية في الجزائر.')}</p></div>
    <div className="footer-contact">
      {store.phone && <a href={`tel:${store.phone.replace(/[^+\d]/g, '')}`} dir="ltr">{store.phone}</a>}
      {store.whatsapp && <a href={`https://wa.me/213${normalizePhone(store.whatsapp).slice(1)}`} target="_blank" rel="noreferrer">WhatsApp</a>}
      {pixel.enabled && <button type="button" onClick={tracking.preferences}>{tr('Confidentialité', 'الخصوصية')}</button>}
    </div>
    <span className="copyright">© {new Date().getFullYear()} {store.name}</span>
  </div></footer>
}

export function StoreFrame({ config, product, children, header = true, footer = true, preview = false }: {
  config: Pick<PublicSettings, 'store' | 'pixel'>; product?: Product; children: ReactNode; header?: boolean; footer?: boolean; preview?: boolean
}) {
  const { store, pixel } = config
  const [language, setLanguage] = useState<Language>(store.language)
  const context = useMemo(() => ({ language, tr: (fr: string, ar: string) => local(language, fr, ar), money: (value: number) => priceLabel(value, language) }), [language])
  const { tr } = context
  useEffect(() => {
    const saved = storage('local', 'kanz-language')
    if (!preview && (saved === 'fr' || saved === 'ar')) setLanguage(saved)
  }, [preview])
  useEffect(() => {
    if (preview) return
    document.documentElement.lang = language
    document.documentElement.dir = language === 'ar' ? 'rtl' : 'ltr'
    return () => { document.documentElement.lang = 'fr'; document.documentElement.dir = 'ltr' }
  }, [language, preview])

  return <Locale.Provider value={context}><div className="store-shell" lang={language} dir={language === 'ar' ? 'rtl' : 'ltr'} style={{ '--brand': store.color } as CSSProperties}>
    <Tracking pixel={pixel} product={product} tr={tr} preview={preview}>
      {header && <>
        <div className="announcement"><PackageCheck size={15} /> {tr('Commandez en ligne, payez à la livraison', 'اطلب عبر الإنترنت وادفع عند الاستلام')}</div>
        <header className="masthead"><div className="wrap mast-inner">
          <Brand name={store.name} logo={store.logo} />
          <nav aria-label={tr('Navigation', 'التنقل')}><a href="/#produits" className="nav-shop">{tr('La boutique', 'المتجر')}</a>
            <label className="language-control"><Globe2 size={16} /><span className="sr-only">{tr('Langue', 'اللغة')}</span>
              <select value={language} onChange={(event) => { const next = event.target.value as Language; storage('local', 'kanz-language', next); setLanguage(next) }}><option value="fr">FR</option><option value="ar">العربية</option></select><ChevronDown size={13} />
            </label>
          </nav>
        </div></header>
      </>}
      {children}
      {footer && <StoreFooter config={config} />}
    </Tracking>
  </div></Locale.Provider>
}

export function Benefits() {
  const { tr } = useLocale()
  return <div className="benefit-wrap wrap"><div className="benefits">
    {[
      [Wallet, tr('Paiement à la livraison', 'الدفع عند الاستلام'), tr('Réglez à réception de votre commande.', 'ادفع عند استلام طلبك.')],
      [Truck, tr('Livraison en Algérie', 'التوصيل في الجزائر'), tr('Consultez les options pour votre wilaya.', 'اطّلع على خيارات التوصيل لولايتك.')],
      [Check, tr('Commande rapide', 'طلب سريع'), tr('Ni compte à créer, ni panier.', 'دون إنشاء حساب أو سلة.')],
    ].map(([Icon, title, caption]) => {
      const BenefitIcon = Icon as typeof Wallet
      return <div className="benefit" key={String(title)}><span className="benefit-icon"><BenefitIcon size={21} strokeWidth={1.7} /></span><div><strong>{String(title)}</strong><p>{String(caption)}</p></div></div>
    })}
  </div></div>
}

export function StoreError({ missing = false }: { missing?: boolean }) {
  return <StoreFrame config={{ store: defaultStore, pixel: defaultPixel }}><main className="wrap simple-state"><span className="section-kicker">Kanz</span><h1>{missing ? 'Page introuvable' : 'Boutique indisponible'}</h1><p>{missing ? 'Ce lien n’est plus disponible ou la page n’a pas été publiée.' : 'La boutique est momentanément indisponible. Réessayez dans quelques instants.'}</p><a className="button primary" href={missing ? '/' : ''}>{missing ? 'Retour à la boutique' : 'Réessayer'} <DirectionArrow /></a></main></StoreFrame>
}

export function Price({ product, surcharge = 0, live = false }: { product: Product; surcharge?: number; live?: boolean }) {
  const { money } = useLocale()
  return <p className="price" aria-live={live ? 'polite' : undefined}><strong>{money(product.price + surcharge)}</strong>{product.originalPrice && product.originalPrice > product.price ? <del>{money(product.originalPrice + surcharge)}</del> : null}</p>
}

export function Placeholder() { return <div className="image-placeholder" aria-hidden="true"><Box size={36} strokeWidth={1.25} /></div> }
