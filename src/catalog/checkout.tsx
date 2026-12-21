import { ArrowDown, CheckCircle2, PackageCheck } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { api, errorCode, payload, storage } from './browser.js'
import { DirectionArrow, useLocale } from './layout.js'
import { feeFor, local, normalizePhone, validMobile } from './model.js'
import type { CheckoutElement, CheckoutElementType, Method, OrderDetails, Place, Product, Receipt } from './model.js'
import type { PublicSettings } from './loaders.js'
import { useTracking } from './tracking.js'
import { ChoiceField, VariantPicker } from './variant-picker.js'
import type { VariantSelection } from './variant-picker.js'

export const receiptKey = 'kanz-current-receipt'

export function BuyLink({ label, className = 'button primary' }: { label?: string; className?: string }) {
  const { tr } = useLocale()
  return <a className={className} href="#commande">{label || tr('Commander', 'اطلب الآن')}<ArrowDown size={17} /></a>
}

const initial: OrderDetails = { name: '', phone: '', wilaya: '', commune: '', method: 'home', address: '', quantity: 1 }

export function Checkout({ config, product, selection, funnelId, preview = false }: { config: PublicSettings; product: Product; selection: VariantSelection; funnelId?: string; preview?: boolean }) {
  const { tr, money, language } = useLocale()
  const tracking = useTracking()
  const { delivery, checkout } = config
  const [order, setOrder] = useState(initial)
  const [communes, setCommunes] = useState<Place[]>([])
  const [loading, setLoading] = useState(false)
  const [loadingError, setLoadingError] = useState(false)
  const [retry, setRetry] = useState(0)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [confirmed, setConfirmed] = useState<Receipt | null>(null)
  const [inView, setInView] = useState(false)
  const card = useRef<HTMLElement>(null)
  const feedback = useRef<HTMLDivElement>(null)
  const pending = useRef(false)
  const started = useRef(false)
  const activeRequest = useRef<{ value: string; key: string } | null>(null)
  const eligible = config.wilayas.filter((wilaya) => feeFor(delivery, product, wilaya.code, 'home') !== null || feeFor(delivery, product, wilaya.code, 'desk') !== null)
  const methods = ([
    { value: 'home', label: tr('À domicile', 'إلى المنزل') },
    { value: 'desk', label: tr('En point de retrait', 'في مكتب الاستلام') },
  ] satisfies { value: Method; label: string }[]).filter(({ value }) => feeFor(delivery, product, order.wilaya, value) !== null)
  const fee = feeFor(delivery, product, order.wilaya, order.method)
  const subtotal = selection.unitPrice * order.quantity
  const total = fee === null ? null : subtotal + fee
  const showProductFields = product.variants.length > 0 || checkout.layout.some(({ type }) => type === 'quantity')

  useEffect(() => {
    if (preview || confirmed || !card.current) return
    const observer = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), { rootMargin: '0px 0px -100px 0px' })
    observer.observe(card.current)
    return () => observer.disconnect()
  }, [preview, confirmed])

  useEffect(() => {
    if (error) feedback.current?.scrollIntoView({ block: 'nearest' })
  }, [error])

  useEffect(() => {
    if (!order.wilaya) return
    const controller = new AbortController()
    setLoading(true)
    setLoadingError(false)
    api<Place[]>(`communes/${order.wilaya}`, { signal: controller.signal }).then((rows) => {
      if (!controller.signal.aborted) setCommunes(rows)
    }).catch(() => {
      if (!controller.signal.aborted) setLoadingError(true)
    }).finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [order.wilaya, retry])

  function update<Key extends keyof OrderDetails>(key: Key, value: OrderDetails[Key]) {
    setOrder((current) => ({ ...current, [key]: value }))
    setError('')
  }

  function chooseWilaya(value: string) {
    setCommunes([])
    setLoading(!!value)
    setLoadingError(false)
    setError('')
    const method = feeFor(delivery, product, value, 'home') === null && feeFor(delivery, product, value, 'desk') !== null ? 'desk' : 'home'
    setOrder((current) => ({ ...current, wilaya: value, commune: '', method }))
  }

  function startCheckout() {
    if (!started.current && !preview) {
      started.current = tracking.event('InitiateCheckout', product, total ?? subtotal, order.quantity)
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (preview || pending.current || confirmed) return
    if (!selection.complete) { setError('variation'); return }
    if (!validMobile(order.phone)) { setError('phone'); return }
    if (total === null || fee === null) { setError('delivery'); return }
    if (!order.commune || loading || loadingError) { setError('location'); return }
    startCheckout()
    pending.current = true
    setBusy(true)
    setError('')
    const body = { ...order, name: order.name.trim(), address: order.method === 'home' ? order.address.trim() : '', phone: normalizePhone(order.phone), productId: product.id, funnelId, selections: selection.choices, expectedUnitPrice: selection.unitPrice, expectedFee: fee }
    const value = JSON.stringify(body)
    if (activeRequest.current?.value !== value) activeRequest.current = { value, key: crypto.randomUUID() }
    try {
      const receipt = await api<Receipt>('order', payload('POST', { ...body, requestKey: activeRequest.current.key }))
      setConfirmed(receipt)
      storage('session', receiptKey, JSON.stringify(receipt))
      if (storage('session', receiptKey)) window.location.assign('/merci')
      else tracking.purchase(receipt)
    } catch (failure) { setError(errorCode(failure)) }
    finally { pending.current = false; setBusy(false) }
  }

  const errorText: Record<string, string> = {
    phone: tr('Saisissez un mobile algérien valide (05, 06 ou 07, suivi de 8 chiffres).', 'أدخل رقم هاتف جزائرياً صالحاً (05 أو 06 أو 07 متبوعاً بثمانية أرقام).'),
    delivery: tr('La livraison n’est pas disponible pour cette sélection.', 'التوصيل غير متاح لهذا الاختيار.'),
    location: tr('Choisissez une commune de la wilaya sélectionnée.', 'اختر بلدية تابعة للولاية المحددة.'),
    address: tr('Indiquez une adresse de livraison complète.', 'أدخل عنوان توصيل كاملاً.'),
    variation: tr('Choisissez une option disponible dans chaque groupe. Actualisez la page si les variantes ont changé.', 'اختر خياراً متاحاً من كل مجموعة. حدّث الصفحة إذا تغيرت الخيارات.'),
    unavailable: tr('Ce produit n’est plus disponible à la commande.', 'هذا المنتج لم يعد متاحاً للطلب.'),
    duplicate: tr('Une commande identique vient d’être reçue. Ne la soumettez pas à nouveau.', 'تم استلام طلب مماثل للتو. لا تعِد إرساله.'),
    quote_changed: tr('Le prix a changé. Actualisez la page pour consulter le nouveau total.', 'تغيّر السعر. حدّث الصفحة لرؤية الإجمالي الجديد.'),
    request_used: tr('Ce formulaire a déjà été utilisé. Actualisez la page.', 'استُخدمت هذه الاستمارة مسبقاً. حدّث الصفحة.'),
  }

  if (confirmed) return <section className="checkout-card simple-state" id="commande"><CheckCircle2 /><h2>{tr('Commande reçue', 'تم استلام الطلب')}</h2><p>{tr('Référence', 'المرجع')} <b dir="ltr">{confirmed.id.slice(0, 8)}</b> · {money(confirmed.total)}</p></section>

  const layout = checkout.layout
  const has = (type: CheckoutElementType) => layout.some((element) => element.type === type)
  const header = has('header')
  let step = 0
  const renderElement = (element: CheckoutElement) => {
    switch (element.type) {
      case 'header': return null
      case 'selectionTitle': return showProductFields ? <h3 key={element.id} className="checkout-title span-all"><span>{String(++step).padStart(2, '0')}</span>{tr('Votre sélection', 'اختيارك')}</h3> : null
      case 'contactTitle': return <h3 key={element.id} className="checkout-title span-all"><span>{String(++step).padStart(2, '0')}</span>{tr('Coordonnées et livraison', 'بياناتك والتوصيل')}</h3>
      case 'variants': return product.variants.length ? <div key={element.id} className="checkout-variants span-all"><VariantPicker groups={product.variants} selection={selection} style={element.style ?? 'buttons'} disabled={busy} /></div> : null
      case 'quantity': return <label key={element.id} className="checkout-quantity span-all">{tr('Quantité', 'الكمية')}<input required type="number" inputMode="numeric" min={1} max={30} step={1} value={order.quantity || ''} onChange={(event) => update('quantity', Number(event.target.value))} /></label>
      case 'name': return <label key={element.id}>{tr('Nom complet', 'الاسم الكامل')}<input required minLength={2} maxLength={100} value={order.name} onChange={(e) => update('name', e.target.value)} autoComplete="name" placeholder={tr('Nom et prénom', 'الاسم واللقب')} /></label>
      case 'phone': return <label key={element.id}>{tr('Téléphone', 'رقم الهاتف')}<input required type="tel" inputMode="tel" maxLength={35} dir="ltr" value={order.phone} onChange={(e) => update('phone', e.target.value)} autoComplete="tel" placeholder="05 00 00 00 00" /></label>
      case 'wilaya': return <label key={element.id}>{tr('Wilaya', 'الولاية')}<select required value={order.wilaya} onChange={(e) => chooseWilaya(e.target.value)}><option value="">{tr('Sélectionnez votre wilaya', 'اختر ولايتك')}</option>{eligible.map((row) => <option key={row.code} value={row.code}>{row.code} — {row[language]}</option>)}</select></label>
      case 'commune': return <div key={element.id} className="checkout-commune"><label>{tr('Commune', 'البلدية')}<select required disabled={!order.wilaya || loading || loadingError} value={order.commune} onChange={(e) => update('commune', e.target.value)}><option value="">{loading ? tr('Chargement…', 'جارٍ التحميل…') : tr('Sélectionnez votre commune', 'اختر بلديتك')}</option>{communes.map((row) => <option key={row.code} value={row.code}>{row[language]}</option>)}</select></label>
        {loadingError && <button type="button" className="text-button" onClick={() => setRetry((count) => count + 1)}>{tr('Réessayer', 'حاول مجدداً')}</button>}</div>
      case 'method': return methods.length > 1 ? <div key={element.id} className="span-all"><ChoiceField label={tr('Mode de livraison', 'طريقة التوصيل')} style={element.style ?? 'buttons'} value={order.method} options={methods} onChange={(value) => update('method', value)} disabled={busy} /></div>
        : methods.length === 1 ? <p key={element.id} className="checkout-method span-all">{tr('Livraison', 'التوصيل')} · <strong>{methods[0].label}</strong></p> : null
      case 'address': return order.wilaya && order.method === 'home' ? <label key={element.id} className="span-all">{tr('Adresse', 'العنوان')}<input required autoComplete="street-address" minLength={4} maxLength={250} value={order.address} onChange={(e) => update('address', e.target.value)} placeholder={tr('Rue, quartier, numéro…', 'الشارع، الحي، الرقم…')} /></label> : null
      case 'breakdown': return <dl key={element.id} className="checkout-totals checkout-breakdown span-all"><div><dt>{tr('Prix unitaire', 'سعر القطعة')}</dt><dd>{money(selection.unitPrice)}</dd></div>
        {order.quantity > 1 && <div><dt>{tr('Produit', 'المنتج')} × {order.quantity}</dt><dd>{money(subtotal)}</dd></div>}</dl>
      case 'summary': return <dl key={element.id} className="checkout-totals span-all" aria-live="polite">
        <div><dt>{tr('Livraison', 'التوصيل')}</dt><dd>{fee === null ? tr('Selon la wilaya', 'حسب الولاية') : fee === 0 ? tr('Gratuite', 'مجاني') : money(fee)}</dd></div>
        <div className="total"><dt>{tr('Total à la livraison', 'الإجمالي عند الاستلام')}</dt><dd>{total === null ? '—' : money(total)}</dd></div>
      </dl>
      case 'text': { const text = local(language, element.text ?? '', element.textAr ?? ''); return text ? <p key={element.id} className="checkout-text span-all">{text}</p> : null }
    }
  }

  return <section ref={card} className="checkout-card" id="commande" aria-labelledby={header ? 'order-heading' : undefined} aria-label={header ? undefined : tr('Votre commande', 'طلبك')} tabIndex={-1}>
    {header && <div className="checkout-head"><span className="checkout-mark"><PackageCheck size={22} strokeWidth={1.7} /></span><div><h2 id="order-heading">{tr('Votre commande', 'طلبك')}</h2><p>{tr('Payez uniquement à la livraison.', 'ادفع عند الاستلام فقط.')}</p></div></div>}
    {!eligible.length && <p className="notice">{tr('La livraison n’est pas encore disponible pour ce produit.', 'التوصيل غير متاح لهذا المنتج حالياً.')}</p>}
    {preview && <p className="notice">{tr('Aperçu : aucune commande ne sera envoyée.', 'معاينة: لن يُرسل أي طلب.')}</p>}
    <form className="checkout-form" onSubmit={submit} onFocus={startCheckout}>
      {layout.map(renderElement)}
      {error && <div ref={feedback} className="notice error span-all" role="alert">{errorText[error] ?? tr('La commande n’a pas pu être confirmée. Vérifiez les informations et réessayez.', 'تعذر تأكيد الطلب. تحقق من المعلومات وحاول مجدداً.')}{error === 'quote_changed' && <button className="text-button" type="button" onClick={() => window.location.reload()}>{tr('Actualiser', 'تحديث')}</button>}</div>}
      <div className={`checkout-action span-all${!preview && eligible.length ? ' mobile-order' : ''}`} data-in-view={inView}>
        <div className="mobile-order-price"><span>{total === null ? tr('Hors livraison', 'دون التوصيل') : tr('À la livraison', 'عند الاستلام')}</span><strong>{money(total ?? subtotal)}</strong></div>
        <BuyLink className="button primary mobile-order-jump" />
        <button className="button primary checkout-submit" disabled={preview || busy || !eligible.length || loading || loadingError} type="submit">{busy ? tr('Envoi…', 'جارٍ الإرسال…') : tr('Confirmer la commande', 'تأكيد الطلب')} <DirectionArrow /></button>
      </div>
    </form>
  </section>
}
