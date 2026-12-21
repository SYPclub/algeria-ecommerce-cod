import { useState } from 'react'
import { ArrowDown, CirclePlay, PackageOpen, Truck } from 'lucide-react'
import { Benefits, DirectionArrow, Placeholder, Price, StoreFrame, useLocale } from './layout.js'
import { BuyLink, Checkout } from './checkout.js'
import type { Funnel, Product, Section } from './model.js'
import { local, videoSource } from './model.js'
import type { PublicSettings } from './loaders.js'
import { useTracking } from './tracking.js'
import { useVariantSelection } from './variant-picker.js'
import type { VariantSelection } from './variant-picker.js'

const hero = '/.netlify/images?url=/img/kanz-parcel.webp'

export function HomePage({ data }: { data: PublicSettings & { products: Product[] } }) {
  return <StoreFrame config={data}><HomeContent products={data.products} /></StoreFrame>
}

function HomeContent({ products }: { products: Product[] }) {
  const { tr, language } = useLocale()
  return <main>
    <div className="wrap hero-wrap"><section className="hero">
      <div className="hero-copy">
        <span className="hero-kicker"><span /> {tr('Votre boutique en Algérie', 'متجرك في الجزائر')}</span>
        <h1>{tr('Les bons choix', 'اختيارات موفقة')}<br /><em>{tr('du quotidien.', 'لكل يوم.')}</em></h1>
        <p>{tr('Des articles choisis pour vous simplifier la vie. Commandez en quelques clics et payez à la réception.', 'منتجات مختارة لتسهيل حياتك. اطلب بنقرات قليلة وادفع عند الاستلام.')}</p>
        <a className="button primary hero-button" href="#produits">{tr('Découvrir la sélection', 'اكتشف المنتجات')} <DirectionArrow /></a>
      </div>
      <figure className="hero-visual">
        <img src={`${hero}&w=840&fm=webp`} srcSet={`${hero}&w=440&fm=webp 440w, ${hero}&w=840&fm=webp 840w, ${hero}&w=1200&fm=webp 1200w`} sizes="(max-width: 700px) 93vw, 50vw" alt={tr('Colis vert avec papier de soie et textile, prêt à être livré', 'طرد أخضر يحتوي على ورق وخامة، جاهز للتوصيل')} fetchPriority="high" />
        <figcaption><Truck size={15} /> {tr('Algérie · Livraison locale', 'الجزائر · توصيل محلي')}</figcaption>
      </figure>
    </section></div>
    <Benefits />
    <section id="produits" className="wrap catalog">
      <div className="catalog-heading"><div><span className="section-kicker">{tr('La boutique', 'المتجر')}</span><h2>{tr('Notre sélection', 'منتجاتنا المختارة')}</h2></div><span className="catalog-marker"><ArrowDown size={19} /></span></div>
      {products.length === 0 ? <div className="empty-catalog"><span className="benefit-icon"><PackageOpen size={24} strokeWidth={1.5} /></span><div><h3>{tr('La sélection se prépare', 'نعمل على تجهيز المجموعة')}</h3><p>{tr('Les premiers articles seront bientôt disponibles.', 'ستتوفر المنتجات الأولى قريباً.')}</p></div></div> : <div className="product-grid">
        {products.map((product) => {
          const name = local(language, product.name, product.nameAr)
          const href = `/produits/${product.slug}`
          return <article className="product-card" key={product.id}>
            <a className="product-thumb" href={href} aria-label={name}>
              {product.images[0] ? <img src={product.images[0]} alt={name} loading="lazy" decoding="async" /> : <Placeholder />}
              {product.originalPrice && product.originalPrice > product.price ? <span className="sale-pill">−{Math.round((1 - product.price / product.originalPrice) * 100)}%</span> : null}
            </a>
            <div className="product-card-body"><h3><a href={href}>{name}</a></h3><Price product={product} /><a className="button secondary small" href={`${href}#commande`}>{tr('Commander', 'اطلب الآن')}<DirectionArrow size={15} /></a></div>
          </article>
        })}
      </div>}
    </section>
  </main>
}

function ProductIntro({ product, selection }: { product: Product; selection: VariantSelection }) {
  const [image, setImage] = useState(0)
  const { tr, language } = useLocale()
  const name = local(language, product.name, product.nameAr)
  const current = product.images[image] ?? product.images[0]
  return <div className="product-detail">
    <div className="offer-gallery"><div className="detail-image">{current ? <img src={current} alt={name} fetchPriority="high" /> : <Placeholder />}</div>
      {product.images.length > 1 && <div className="gallery-thumbs">{product.images.map((src, index) => <button type="button" key={`${src}-${index}`} aria-pressed={index === image} aria-label={`${tr('Image', 'صورة')} ${index + 1}`} onClick={() => setImage(index)}><img loading="lazy" src={src} alt="" /></button>)}</div>}
    </div>
    <section className="product-intro">
      <div className="offer-heading"><span className="section-kicker">{tr('Paiement à la livraison', 'الدفع عند الاستلام')}</span><h1>{name}</h1></div>
      <div className="offer-price"><Price product={product} surcharge={selection.surcharge} live /></div>
      <p className="product-description">{local(language, product.description, product.descriptionAr)}</p>
      <BuyLink className="button primary product-intro-buy" />
    </section>
  </div>
}

export function ProductPage({ config, product, preview = false }: { config: PublicSettings; product: Product; preview?: boolean }) {
  return <StoreFrame config={config} product={product} preview={preview}><ProductContent key={product.id} config={config} product={product} preview={preview} /></StoreFrame>
}

function ProductContent({ config, product, preview }: { config: PublicSettings; product: Product; preview: boolean }) {
  const selection = useVariantSelection(product)
  const { language, tr } = useLocale()
  const description = local(language, product.description, product.descriptionAr)
  return <main className="wrap product-page"><ProductIntro product={product} selection={selection} /><Checkout config={config} product={product} selection={selection} preview={preview} />
    {description && <details className="mobile-description"><summary>{tr('À propos du produit', 'عن المنتج')}</summary><p className="product-description">{description}</p></details>}
  </main>
}

function Video({ section }: { section: Section }) {
  const [on, setOn] = useState(false)
  const { tr } = useLocale()
  const source = videoSource(section.url)
  if (!source) return null
  if (!on) return <button type="button" className="video-load" onClick={() => setOn(true)}><CirclePlay size={32} /><span>{section.title || tr('Lire la vidéo', 'تشغيل الفيديو')}</span></button>
  return source.type === 'youtube'
    ? <iframe className="section-video" title={section.title || tr('Vidéo', 'فيديو')} src={source.url} referrerPolicy="strict-origin-when-cross-origin" allow="encrypted-media; fullscreen; picture-in-picture" allowFullScreen />
    : <video className="section-video" src={source.url} controls playsInline preload="metadata" />
}

function CodeFrame({ section }: { section: Section }) {
  const css = section.css.replace(/<\/style/gi, '<\\/style')
  const js = section.js.replace(/<\/script/gi, '<\\/script')
  const policy = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; media-src data: blob:; form-action 'none'; base-uri 'none'"
  const srcDoc = `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${policy}"><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0;font-family:system-ui,sans-serif}${css}</style></head><body>${section.html}<script>${js}</script></body></html>`
  return <iframe loading="lazy" className="section-code" title={section.title || 'Contenu personnalisé'} sandbox="allow-scripts" referrerPolicy="no-referrer" height={section.height} srcDoc={srcDoc} />
}

function FunnelContent({ funnel, product, config, preview }: { funnel: Funnel; product: Product; config: PublicSettings; preview: boolean }) {
  const { language, tr } = useLocale()
  const tracking = useTracking()
  const selection = useVariantSelection(product)
  return <main className={`funnel-page ${funnel.sticky && !preview ? 'funnel-sticky' : ''}`}>
    <div className="funnel-inner">
      {product.images[0] && <div className="detail-image funnel-product-image"><img src={product.images[0]} alt={local(language, product.name, product.nameAr)} loading="lazy" /></div>}
      <div className="funnel-title">
        <div className="offer-heading"><span className="section-kicker">{tr('Paiement à la livraison', 'الدفع عند الاستلام')}</span><h1>{local(language, funnel.name, funnel.nameAr)}</h1></div>
        <div className="offer-price"><Price product={product} surcharge={selection.surcharge} live /></div>
      </div>
      {funnel.sections.map((section, index) => <section className={`funnel-section funnel-${section.type}`} key={section.id}>
        {section.type === 'text' && <>{section.title && <h2>{section.title}</h2>}{section.text && <p>{section.text}</p>}</>}
        {section.type === 'image' && section.url && <img src={section.url} alt={section.title} loading={index === 0 ? 'eager' : 'lazy'} decoding="async" />}
        {section.type === 'video' && <Video section={section} />}
        {section.type === 'button' && <BuyLink label={section.title} />}
        {section.type === 'code' && <CodeFrame section={section} />}
      </section>)}
      <Checkout config={config} product={product} funnelId={funnel.id} selection={selection} preview={preview} />
      {!preview && !funnel.footer && config.pixel.enabled && <div className="mt-5 text-center"><button type="button" className="text-button" onClick={tracking.preferences}>{tr('Confidentialité', 'الخصوصية')}</button></div>}
    </div>
    {funnel.sticky && !preview && <div className="sticky-buy"><Price product={product} surcharge={selection.surcharge} /><BuyLink /></div>}
  </main>
}

export function FunnelPage({ config, product, funnel, preview = false }: { config: PublicSettings; product: Product; funnel: Funnel; preview?: boolean }) {
  return <StoreFrame config={config} product={product} header={funnel.header} footer={funnel.footer} preview={preview}><FunnelContent key={`${funnel.id}:${product.id}`} config={config} product={product} funnel={funnel} preview={preview} /></StoreFrame>
}
