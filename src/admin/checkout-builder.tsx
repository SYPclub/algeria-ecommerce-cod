import { ArrowDown, ArrowUp, GripVertical, Lock, Monitor, Plus, Smartphone, Trash2 } from 'lucide-react'
import { useState } from 'react'
import type { DragEvent } from 'react'
import { Checkout } from '../catalog/checkout.js'
import { StoreFrame } from '../catalog/layout.js'
import type { PublicSettings } from '../catalog/loaders.js'
import { checkoutElementTypes, maxCheckoutTexts, requiredCheckoutElements, styledCheckoutElements } from '../catalog/model.js'
import type { CheckoutElement, CheckoutElementType, CheckoutSettings, ChoiceStyle, Product } from '../catalog/model.js'
import { useVariantSelection } from '../catalog/variant-picker.js'
import { useSave } from './settings.js'
import { useAdmin } from './shared.js'

const sampleProduct: Product = {
  id: 'preview', slug: 'apercu', name: 'Produit exemple', nameAr: 'منتج تجريبي', description: '', descriptionAr: '', price: 2900, originalPrice: null,
  images: [], enabled: true, freeShipping: false,
  variants: [{ id: 'size', name: 'Taille', nameAr: 'المقاس', priced: false, options: [{ id: 's', name: 'S', nameAr: 'S', surcharge: 0 }, { id: 'm', name: 'M', nameAr: 'M', surcharge: 0 }, { id: 'l', name: 'L', nameAr: 'L', surcharge: 0 }] }],
}

const isRequired = (type: CheckoutElementType) => (requiredCheckoutElements as readonly string[]).includes(type)
const isStyled = (type: CheckoutElementType) => (styledCheckoutElements as readonly string[]).includes(type)

function move<T>(items: T[], from: number, to: number) {
  const next = [...items]
  const [item] = next.splice(from, 1)
  next.splice(to, 0, item)
  return next
}

function Preview({ config, checkout, device }: { config: PublicSettings; checkout: CheckoutSettings; device: 'mobile' | 'desktop' }) {
  const { language } = useAdmin()
  const selection = useVariantSelection(sampleProduct)
  const settings = { ...config, checkout, store: { ...config.store, language } }
  return <div className={`preview-frame checkout-preview ${device}`}>
    <StoreFrame key={language} config={settings} header={false} footer={false} preview><Checkout config={settings} product={sampleProduct} selection={selection} preview /></StoreFrame>
  </div>
}

export function CheckoutBuilder({ config, onSaved }: { config: PublicSettings; onSaved: (value: CheckoutSettings) => void }) {
  const { tr } = useAdmin()
  const [layout, setLayout] = useState(config.checkout.layout)
  const [dragging, setDragging] = useState<number | null>(null)
  const [over, setOver] = useState<number | null>(null)
  const [device, setDevice] = useState<'mobile' | 'desktop'>('mobile')
  const control = useSave<CheckoutSettings>('checkout', (saved) => { setLayout(saved.layout); onSaved(saved) })

  const labels: Record<CheckoutElementType, string> = {
    header: tr('En-tête « Votre commande »', 'العنوان « طلبك »'),
    selectionTitle: tr('Titre « Votre sélection »', 'عنوان « اختيارك »'),
    variants: tr('Variantes du produit', 'خيارات المنتج'),
    quantity: tr('Quantité', 'الكمية'),
    contactTitle: tr('Titre « Coordonnées et livraison »', 'عنوان « بياناتك والتوصيل »'),
    name: tr('Nom complet', 'الاسم الكامل'),
    phone: tr('Téléphone', 'رقم الهاتف'),
    wilaya: tr('Wilaya', 'الولاية'),
    commune: tr('Commune', 'البلدية'),
    method: tr('Mode de livraison', 'طريقة التوصيل'),
    address: tr('Adresse (livraison à domicile)', 'العنوان (التوصيل للمنزل)'),
    breakdown: tr('Détail des prix', 'تفاصيل السعر'),
    summary: tr('Livraison et total', 'التوصيل والإجمالي'),
    text: tr('Texte libre', 'نص حر'),
  }

  const headerIndex = layout.findIndex(({ type }) => type === 'header')
  const rows = layout.map((element, index) => ({ element, index })).filter(({ element }) => element.type !== 'header')
  const present = new Set(layout.map(({ type }) => type))
  const texts = layout.filter(({ type }) => type === 'text').length
  const addable = checkoutElementTypes.filter((type) => type === 'text' ? texts < maxCheckoutTexts : !present.has(type))

  const patch = (index: number, value: Partial<CheckoutElement>) => setLayout((current) => current.map((element, at) => at === index ? { ...element, ...value } : element))
  const remove = (index: number) => setLayout((current) => current.filter((_, at) => at !== index))
  const add = (type: CheckoutElementType) => setLayout((current) => {
    const element: CheckoutElement = type === 'text' ? { id: `text-${Date.now().toString(36)}`, type, text: '', textAr: '' } : { id: type, type }
    if (type === 'header') return [element, ...current]
    const summary = current.findIndex((item) => item.type === 'summary')
    return summary < 0 ? [...current, element] : [...current.slice(0, summary), element, ...current.slice(summary)]
  })
  const shift = (index: number, direction: -1 | 1) => {
    const position = rows.findIndex((row) => row.index === index) + direction
    if (position >= 0 && position < rows.length) setLayout((current) => move(current, index, rows[position].index))
  }

  function drop(event: DragEvent, target: number) {
    event.preventDefault()
    if (dragging !== null && dragging !== target) setLayout((current) => move(current, dragging, target))
    setDragging(null); setOver(null)
  }

  const invalidText = layout.some(({ type, text, textAr }) => type === 'text' && !text?.trim() && !textAr?.trim())
  const draft = { layout }

  return <div className="checkout-builder">
    <form className="admin-card admin-form" onSubmit={(event) => void control.save(event, draft)}>
      <h3>{tr('Éléments du formulaire', 'عناصر الاستمارة')}</h3>
      <p className="muted">{tr('Glissez les éléments pour changer leur ordre. Les champs indispensables à la commande ne peuvent pas être supprimés. Le bouton de confirmation reste toujours en bas.', 'اسحب العناصر لتغيير ترتيبها. لا يمكن حذف الحقول الضرورية للطلب. يبقى زر التأكيد دائماً في الأسفل.')}</p>
      {control.feedback}
      <div className="builder-pinned">
        <span>{labels.header}</span>
        {headerIndex >= 0 ? <button type="button" className="icon-button" title={tr('Retirer', 'إزالة')} aria-label={`${tr('Retirer', 'إزالة')} — ${labels.header}`} onClick={() => remove(headerIndex)}><Trash2 size={16} /></button>
          : <button type="button" className="button secondary small" onClick={() => add('header')}><Plus size={15} />{tr('Afficher', 'إظهار')}</button>}
      </div>
      <ol className="builder-list" onDragLeave={() => setOver(null)}>
        {rows.map(({ element, index }, position) => <li key={element.id} draggable className={`builder-item${dragging === index ? ' dragging' : ''}${over === index && dragging !== index ? ' over' : ''}`}
          onDragStart={(event) => { setDragging(index); event.dataTransfer.effectAllowed = 'move'; event.dataTransfer.setData('text/plain', element.id) }}
          onDragEnd={() => { setDragging(null); setOver(null) }}
          onDragOver={(event) => { event.preventDefault(); if (over !== index) setOver(index) }}
          onDrop={(event) => drop(event, index)}>
          <div className="builder-row">
            <GripVertical size={18} className="builder-grip" aria-hidden />
            <strong>{labels[element.type]}</strong>
            {isRequired(element.type) && <Lock size={14} className="muted" aria-label={tr('Obligatoire', 'إلزامي')} />}
            <span className="builder-tools">
              <button type="button" className="icon-button" disabled={position === 0} aria-label={`${tr('Monter', 'تحريك للأعلى')} — ${labels[element.type]}`} onClick={() => shift(index, -1)}><ArrowUp size={16} /></button>
              <button type="button" className="icon-button" disabled={position === rows.length - 1} aria-label={`${tr('Descendre', 'تحريك للأسفل')} — ${labels[element.type]}`} onClick={() => shift(index, 1)}><ArrowDown size={16} /></button>
              {!isRequired(element.type) && <button type="button" className="icon-button" title={tr('Retirer', 'إزالة')} aria-label={`${tr('Retirer', 'إزالة')} — ${labels[element.type]}`} onClick={() => remove(index)}><Trash2 size={16} /></button>}
            </span>
          </div>
          {isStyled(element.type) && <div className="builder-style" role="group" aria-label={`${tr('Affichage', 'طريقة العرض')} — ${labels[element.type]}`}>
            {([['buttons', tr('Boutons de choix', 'أزرار الاختيار')], ['dropdown', tr('Liste déroulante', 'قائمة منسدلة')]] as [ChoiceStyle, string][]).map(([style, label]) =>
              <button key={style} type="button" className="button secondary small" aria-pressed={(element.style ?? 'buttons') === style} onClick={() => patch(index, { style })}>{label}</button>)}
          </div>}
          {element.type === 'text' && <div className="fields">
            <label>{tr('Texte (français)', 'النص (فرنسية)')}<textarea rows={2} maxLength={300} value={element.text ?? ''} onChange={(event) => patch(index, { text: event.target.value })} /></label>
            <label>{tr('Texte (arabe)', 'النص (عربية)')}<textarea rows={2} maxLength={300} dir="rtl" value={element.textAr ?? ''} onChange={(event) => patch(index, { textAr: event.target.value })} /></label>
          </div>}
        </li>)}
      </ol>
      {addable.some((type) => type !== 'header') && <div className="builder-add"><span className="muted">{tr('Ajouter :', 'إضافة:')}</span>
        {addable.filter((type) => type !== 'header').map((type) => <button key={type} type="button" className="button secondary small" onClick={() => add(type)}><Plus size={15} />{labels[type]}</button>)}
      </div>}
      {invalidText && <p className="notice error" role="alert">{tr('Chaque texte libre doit contenir au moins une langue.', 'يجب أن يحتوي كل نص حر على لغة واحدة على الأقل.')}</p>}
      <div className="edit-actions">
        <button type="submit" className="button primary" disabled={control.pending || invalidText}>{tr('Enregistrer le formulaire', 'حفظ الاستمارة')}</button>
        <button type="button" className="button secondary" disabled={control.pending} onClick={() => setLayout(config.checkout.layout)}>{tr('Annuler les modifications', 'إلغاء التعديلات')}</button>
      </div>
    </form>
    <div className="admin-card preview-card">
      <div className="preview-tools">
        <button type="button" className="icon-button" aria-pressed={device === 'mobile'} aria-label={tr('Aperçu mobile', 'معاينة الهاتف')} onClick={() => setDevice('mobile')}><Smartphone size={18} /></button>
        <button type="button" className="icon-button" aria-pressed={device === 'desktop'} aria-label={tr('Aperçu ordinateur', 'معاينة الكمبيوتر')} onClick={() => setDevice('desktop')}><Monitor size={18} /></button>
      </div>
      <Preview config={config} checkout={draft} device={device} />
    </div>
  </div>
}
