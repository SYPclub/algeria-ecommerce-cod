import { useState } from 'react'
import type { FormEvent } from 'react'
import { api, errorCode, payload } from '../catalog/browser.js'
import type { PublicSettings } from '../catalog/loaders.js'
import type { CheckoutSettings, ChoiceStyle, Delivery, Language, Pixel, Rate, Store } from '../catalog/model.js'
import { Feedback, ImagePicker, Toggle, nullableNumber, useAdmin } from './shared.js'

function useSave<Value>(key: 'store' | 'delivery' | 'pixel' | 'checkout', onSaved: (value: Value) => void) {
  const { tr } = useAdmin()
  const [state, setState] = useState({ pending: false, error: '', saved: false })
  async function save(event: FormEvent<HTMLFormElement>, value: Value) {
    event.preventDefault()
    if (state.pending) return
    setState({ pending: true, error: '', saved: false })
    try {
      onSaved(await api<Value>(`admin/settings/${key}`, payload('PUT', value)))
      setState({ pending: false, error: '', saved: true })
    } catch (error) { setState({ pending: false, error: errorCode(error), saved: false }) }
  }
  return { save, pending: state.pending, feedback: <Feedback error={state.error} success={state.saved ? tr('Paramètres enregistrés.', 'تم حفظ الإعدادات.') : ''} /> }
}

export function CheckoutAdmin({ value, onSaved }: { value: CheckoutSettings; onSaved: (value: CheckoutSettings) => void }) {
  const { tr } = useAdmin()
  const [checkout, setCheckout] = useState(value)
  const control = useSave('checkout', onSaved)
  const styles = [
    ['variants', tr('Variantes du produit', 'خيارات المنتج')],
    ['method', tr('Mode de livraison', 'طريقة التوصيل')],
  ] as const
  return <form className="admin-card admin-form" onSubmit={(event) => void control.save(event, checkout)}>
    <h3>{tr('Formulaire de commande', 'استمارة الطلب')}</h3>
    <p className="muted">{tr('Ces réglages s’appliquent aux fiches produit et aux pages de vente. Pour ajouter ou supprimer des variantes, ouvrez Produits → Variantes.', 'تُطبَّق هذه الإعدادات على صفحات المنتجات وصفحات البيع. لإضافة خيارات المنتج أو حذفها، انتقل إلى المنتجات ← خيارات المنتج.')}</p>
    {control.feedback}
    <div className="fields">{styles.map(([key, label]) => <label key={key}>{label}
      <select value={checkout[key]} onChange={(event) => setCheckout((current) => ({ ...current, [key]: event.target.value as ChoiceStyle }))}>
        <option value="buttons">{tr('Boutons de choix', 'أزرار الاختيار')}</option>
        <option value="dropdown">{tr('Liste déroulante', 'قائمة منسدلة')}</option>
      </select>
    </label>)}</div>
    <div className="toggle-row">
      <Toggle label={tr('Afficher la quantité', 'إظهار الكمية')} checked={checkout.quantity} onChange={(quantity) => setCheckout((current) => ({ ...current, quantity }))} />
      <Toggle label={tr('Afficher le détail des prix', 'إظهار تفاصيل السعر')} checked={checkout.breakdown} onChange={(breakdown) => setCheckout((current) => ({ ...current, breakdown }))} />
    </div>
    <p className="muted">{tr('Quantité masquée : une unité par commande. Les coordonnées, les frais de livraison et le total restent visibles.', 'عند إخفاء الكمية تُطلب قطعة واحدة. تبقى بيانات التوصيل ورسومه والإجمالي ظاهرة.')}</p>
    <button type="submit" className="button primary" disabled={control.pending}>{tr('Enregistrer le formulaire', 'حفظ الاستمارة')}</button>
  </form>
}

export function StoreAdmin({ value, onSaved }: { value: Store; onSaved: (value: Store) => void }) {
  const { tr } = useAdmin()
  const [store, setStore] = useState(value)
  const [uploading, setUploading] = useState(false)
  const control = useSave('store', onSaved)
  const update = <Key extends keyof Store>(key: Key, next: Store[Key]) => setStore((current) => ({ ...current, [key]: next }))
  return <form className="admin-card admin-form" onSubmit={(event) => void control.save(event, store)}>
    <h3>{tr('Identité de la boutique', 'هوية المتجر')}</h3>
    {control.feedback}
    <div className="fields">
      <label>{tr('Nom de la boutique', 'اسم المتجر')}<input value={store.name} maxLength={80} required onChange={(event) => update('name', event.target.value)} /></label>
      <label>{tr('Langue par défaut', 'اللغة الافتراضية')}<select value={store.language} onChange={(event) => update('language', event.target.value as Language)}><option value="fr">Français</option><option value="ar">العربية</option></select></label>
      <label>{tr('Téléphone', 'الهاتف')}<input type="tel" dir="ltr" value={store.phone} maxLength={32} onChange={(event) => update('phone', event.target.value)} /></label>
      <label>{tr('Numéro WhatsApp', 'رقم واتساب')}<input type="tel" dir="ltr" value={store.whatsapp} maxLength={32} onChange={(event) => update('whatsapp', event.target.value)} /></label>
      <label>{tr('Couleur de la marque', 'لون العلامة التجارية')}<div className="color-setting"><input type="color" value={store.color} onChange={(event) => update('color', event.target.value)} /><span dir="ltr">{store.color}</span></div></label>
      <div className="field-block"><strong>Logo</strong><ImagePicker values={store.logo ? [store.logo] : []} onBusy={setUploading} onChange={(values) => update('logo', values[0] ?? '')} /></div>
    </div>
    <button className="button primary" type="submit" disabled={control.pending || uploading}>{tr('Enregistrer', 'حفظ')}</button>
  </form>
}

export function PixelAdmin({ value, onSaved }: { value: Pixel; onSaved: (value: Pixel) => void }) {
  const { tr } = useAdmin()
  const [pixel, setPixel] = useState(value)
  const control = useSave('pixel', onSaved)
  return <form className="admin-card admin-form" onSubmit={(event) => void control.save(event, pixel)}>
    <h3>{tr('Suivi des conversions', 'تتبّع التحويلات')}</h3><p className="muted">{tr('Le suivi s’active uniquement avec le consentement du visiteur. L’administration n’est jamais suivie.', 'يُفعّل التتبع فقط بعد موافقة الزائر. لا يتم تتبع لوحة الإدارة.')}</p>
    {control.feedback}
    <label className="compact-field">{tr('Identifiant Meta Pixel', 'معرّف ميتا بيكسل')}<input type="text" inputMode="numeric" dir="ltr" pattern="[0-9]{5,25}" maxLength={25} required={pixel.enabled} value={pixel.id} onChange={(event) => setPixel((current) => ({ ...current, id: event.target.value }))} /></label>
    <Toggle label={tr('Activer le suivi Meta Pixel', 'تفعيل تتبع ميتا بيكسل')} checked={pixel.enabled} onChange={(enabled) => setPixel((current) => ({ ...current, enabled }))} />
    <button className="button primary" type="submit" disabled={control.pending}>{tr('Enregistrer', 'حفظ')}</button>
  </form>
}

const blankRate: Rate = { enabled: false, home: null, desk: null }

export function DeliveryAdmin({ config, onSaved }: { config: PublicSettings; onSaved: (value: Delivery) => void }) {
  const { tr, language } = useAdmin()
  const [delivery, setDelivery] = useState(config.delivery)
  const [filter, setFilter] = useState('')
  const control = useSave('delivery', onSaved)
  const filtered = config.wilayas.filter((row) => `${row.code} ${row.fr} ${row.ar}`.toLowerCase().includes(filter.trim().toLowerCase()))
  const rateChange = (code: string, patch: Partial<Rate>) => setDelivery((current) => ({ ...current, rates: { ...current.rates, [code]: { ...(current.rates[code] ?? blankRate), ...patch } } }))
  return <form className="admin-stack" onSubmit={(event) => void control.save(event, delivery)}>
    <div className="admin-card admin-form"><h3>{tr('Options de livraison', 'خيارات التوصيل')}</h3>
      <p className="muted">{tr('Aucun tarif n’est prérempli. Activez chaque wilaya desservie et saisissez les prix de votre transporteur.', 'لا توجد أسعار جاهزة. فعّل الولايات التي تخدمها وأدخل أسعار شركة التوصيل.')}</p>
      {control.feedback}
      <label className="compact-field">{tr('Tarif par défaut (DA)', 'التعرفة الافتراضية (د.ج)')}<input type="number" min={0} max={10000000} step={1} value={delivery.defaultPrice ?? ''} placeholder={tr('Non défini', 'غير محدد')} onChange={(event) => setDelivery((current) => ({ ...current, defaultPrice: nullableNumber(event.target.value) }))} /></label>
      <div className="toggle-row"><Toggle label={tr('Livraison gratuite', 'توصيل مجاني')} checked={delivery.free} onChange={(free) => setDelivery((current) => ({ ...current, free }))} /><Toggle label={tr('Activer Stop Desk', 'تفعيل الاستلام من المكتب')} checked={delivery.desk} onChange={(desk) => setDelivery((current) => ({ ...current, desk }))} /></div>
      <button type="submit" className="button primary" disabled={control.pending}>{tr('Enregistrer tous les tarifs', 'حفظ جميع التعرفات')}</button>
    </div>
    <div className="admin-card admin-form"><div className="admin-actions"><h3>{tr('Tarifs par wilaya', 'التعرفة حسب الولاية')}</h3><input className="search-input" type="search" aria-label={tr('Filtrer les wilayas', 'تصفية الولايات')} placeholder={tr('Rechercher une wilaya', 'البحث عن ولاية')} value={filter} onChange={(event) => setFilter(event.target.value)} /></div>
      <p className="muted">{tr('Un prix vide utilise le tarif par défaut, s’il est défini. Sinon ce mode est indisponible.', 'الخانة الفارغة تستخدم التعرفة الافتراضية إن كانت محددة، وإلا فلن تتوفر طريقة التوصيل.')}</p>
      <div className="table-wrap"><table className="admin-table delivery-table"><thead><tr><th>{tr('Code', 'الرمز')}</th><th>{tr('Wilaya', 'الولاية')}</th><th>{tr('Domicile (DA)', 'المنزل (د.ج)')}</th><th>{tr('Stop Desk (DA)', 'المكتب (د.ج)')}</th><th>{tr('Activée', 'مفعلة')}</th></tr></thead><tbody>
        {filtered.map((row) => {
          const rate = delivery.rates[row.code] ?? blankRate
          return <tr key={row.code}><td>{row.code}</td><th scope="row">{row[language]}</th><td><input aria-label={`${row[language]} — ${tr('domicile', 'المنزل')}`} type="number" min={0} max={10000000} step={1} value={rate.home ?? ''} placeholder="—" onChange={(event) => rateChange(row.code, { home: nullableNumber(event.target.value) })} /></td><td><input aria-label={`${row[language]} — Stop Desk`} type="number" min={0} max={10000000} step={1} value={rate.desk ?? ''} placeholder="—" onChange={(event) => rateChange(row.code, { desk: nullableNumber(event.target.value) })} /></td><td><input type="checkbox" aria-label={`${row[language]} — ${tr('activée', 'مفعلة')}`} checked={rate.enabled} onChange={(event) => rateChange(row.code, { enabled: event.target.checked })} /></td></tr>
        })}
      </tbody></table></div>
      {!filtered.length && <p className="muted">{tr('Aucune wilaya ne correspond.', 'لا توجد ولاية مطابقة.')}</p>}
      <button type="submit" className="button primary" disabled={control.pending}>{tr('Enregistrer tous les tarifs', 'حفظ جميع التعرفات')}</button>
    </div>
  </form>
}
