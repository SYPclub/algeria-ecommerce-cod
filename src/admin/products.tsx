import { Copy, Eye, Pencil, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import type { FormEvent } from 'react'
import { api, errorCode, payload } from '../catalog/browser.js'
import type { PublicSettings } from '../catalog/loaders.js'
import { Placeholder } from '../catalog/layout.js'
import { defaultProduct, priceLabel } from '../catalog/model.js'
import type { Product, ProductInput } from '../catalog/model.js'
import { ProductPage } from '../catalog/pages.js'
import { ProductVariants } from './product-variants.js'
import { Empty, Feedback, ImagePicker, Loading, Toggle, nullableNumber, slugify, useAdmin, useRemote } from './shared.js'

type Draft = ProductInput & { id?: string }

export function ProductsAdmin({ config }: { config: PublicSettings }) {
  const { tr, language } = useAdmin()
  const remote = useRemote<Product[]>('admin/products')
  const [draft, setDraft] = useState<Draft | null>(null)
  const [state, setState] = useState({ error: '', success: '', busy: false })
  const [preview, setPreview] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [importing, setImporting] = useState(false)
  const [priceText, setPriceText] = useState('')

  function open(product: Draft) {
    setPriceText(product.price ? String(product.price) : '')
    setState({ error: '', success: '', busy: false }); setPreview(false); setDraft(product)
  }
  const update = <Key extends keyof Draft>(key: Key, value: Draft[Key]) => setDraft((current) => current ? { ...current, [key]: value } : current)

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!draft || state.busy || uploading || importing) return
    setState({ error: '', success: '', busy: true })
    try {
      const input = { ...draft, price: Number(priceText) }
      const saved = await api<Product>(`admin/products${draft.id ? `/${draft.id}` : ''}`, payload(draft.id ? 'PUT' : 'POST', input))
      setDraft(saved); remote.reload(); setState({ error: '', success: tr('Produit enregistré.', 'تم حفظ المنتج.'), busy: false })
    } catch (failure) { setState({ error: errorCode(failure), success: '', busy: false }) }
  }

  async function remove(product: Product) {
    if (state.busy || !window.confirm(tr(`Supprimer « ${product.name} » et ses pages de vente ? Les commandes sont conservées.`, `حذف «${product.name}» وصفحات بيعه؟ ستبقى الطلبات محفوظة.`))) return
    setState({ error: '', success: '', busy: true })
    try { await api(`admin/products/${product.id}`, { method: 'DELETE' }); remote.reload(); setState({ error: '', success: tr('Produit supprimé.', 'تم حذف المنتج.'), busy: false }) }
    catch (failure) { setState({ error: errorCode(failure), success: '', busy: false }) }
  }

  return <div className="admin-stack">
    <div className="admin-actions"><p>{tr('Gérez les articles visibles dans votre boutique.', 'أدر المنتجات المعروضة في متجرك.')}</p>
      {draft ? <button className="button secondary small" type="button" disabled={state.busy || uploading || importing} onClick={() => { setDraft(null); setPreview(false); setState({ error: '', success: '', busy: false }) }}>{tr('Retour aux produits', 'العودة للمنتجات')}</button> : <button type="button" className="button primary small" onClick={() => open({ ...defaultProduct })}><Plus size={17} />{tr('Nouveau produit', 'منتج جديد')}</button>}
    </div>
    <Feedback error={state.error || remote.error} success={state.success} />
    {draft ? <>
      <form className="admin-card admin-form" onSubmit={save}>
        <h3>{draft.id ? tr('Modifier le produit', 'تعديل المنتج') : tr('Nouveau produit', 'منتج جديد')}</h3>
        <div className="fields">
          <label>{tr('Nom (français)', 'الاسم (فرنسي)')}<input value={draft.name} required maxLength={140} onChange={(event) => {
            const name = event.target.value
            setDraft((current) => current ? { ...current, name, slug: !current.id && (!current.slug || current.slug === slugify(current.name)) ? slugify(name) : current.slug } : current)
          }} /></label>
          <label>{tr('Nom (arabe, facultatif)', 'الاسم (عربي، اختياري)')}<input dir="rtl" value={draft.nameAr} maxLength={140} onChange={(event) => update('nameAr', event.target.value)} /></label>
          <label className="span-all">{tr('Adresse du produit', 'رابط المنتج')}<div className="prefix-input" dir="ltr"><span>/produits/</span><input value={draft.slug} required pattern="[a-z0-9]+(?:-[a-z0-9]+)*" maxLength={100} onChange={(event) => update('slug', event.target.value)} placeholder="mon-produit" /></div></label>
          <label>{tr('Description (français)', 'الوصف (فرنسي)')}<textarea value={draft.description} maxLength={12000} rows={4} onChange={(event) => update('description', event.target.value)} /></label>
          <label>{tr('Description (arabe, facultatif)', 'الوصف (عربي، اختياري)')}<textarea dir="rtl" value={draft.descriptionAr} maxLength={12000} rows={4} onChange={(event) => update('descriptionAr', event.target.value)} /></label>
          <label>{tr('Prix de vente (DA)', 'سعر البيع (د.ج)')}<input type="number" min={1} max={10000000} step={1} required value={priceText} onChange={(event) => setPriceText(event.target.value)} /></label>
          <label>{tr('Prix d’origine (DA)', 'السعر الأصلي (د.ج)')}<input type="number" min={1} max={10000000} step={1} value={draft.originalPrice ?? ''} onChange={(event) => update('originalPrice', nullableNumber(event.target.value))} /></label>
          <div className="span-all field-block"><strong>{tr('Images produit', 'صور المنتج')}</strong><ImagePicker values={draft.images} max={16} onBusy={setUploading} onChange={(images) => update('images', images)} /></div>
        </div>
        <ProductVariants groups={draft.variants} sources={(remote.data ?? []).filter((product) => product.id !== draft.id && product.variants.length > 0)} disabled={state.busy} onChange={(groups) => update('variants', groups)} onBusy={setImporting} />
        <div className="toggle-row"><Toggle label={tr('Produit actif', 'المنتج نشط')} checked={draft.enabled} onChange={(value) => update('enabled', value)} /><Toggle label={tr('Livraison gratuite', 'توصيل مجاني')} checked={draft.freeShipping} onChange={(value) => update('freeShipping', value)} /></div>
        <div className="edit-actions"><button className="button primary" disabled={state.busy || uploading || importing} type="submit">{tr('Enregistrer', 'حفظ')}</button><button type="button" className="button secondary" onClick={() => setPreview((value) => !value)}><Eye size={17} />{preview ? tr('Fermer l’aperçu', 'إغلاق المعاينة') : tr('Aperçu', 'معاينة')}</button>{draft.id && draft.enabled && <a className="text-button" href={`/produits/${draft.slug}`} target="_blank" rel="noreferrer">{tr('Ouvrir la page publique', 'فتح الصفحة العامة')}</a>}</div>
      </form>
      {preview && <div className="preview-frame"><ProductPage config={config} product={{ ...draft, name: draft.name || tr('Aperçu du produit', 'معاينة المنتج'), price: Number(priceText), id: draft.id ?? 'preview' }} preview /></div>}
    </> : remote.data ? remote.data.length ? <div className="admin-card table-wrap"><table className="admin-table"><thead><tr><th>{tr('Produit', 'المنتج')}</th><th>{tr('Prix', 'السعر')}</th><th>{tr('Visibilité', 'الظهور')}</th><th>{tr('Actions', 'الإجراءات')}</th></tr></thead><tbody>
      {remote.data.map((product) => <tr key={product.id}><td><div className="row-product"><span>{product.images[0] ? <img src={product.images[0]} alt="" /> : <Placeholder />}</span><div><strong>{product.name}</strong><small dir="ltr">/produits/{product.slug}</small></div></div></td>
        <td>{priceLabel(product.price, language)}</td><td><span className={`status ${product.enabled ? 'active' : ''}`}>{product.enabled ? tr('Actif', 'نشط') : tr('Inactif', 'غير نشط')}</span></td>
        <td><div className="row-actions"><button type="button" className="icon-button" title={tr('Modifier', 'تعديل')} aria-label={tr('Modifier', 'تعديل')} onClick={() => open(product)}><Pencil size={16} /></button><button type="button" className="icon-button" title={tr('Dupliquer', 'تكرار')} aria-label={tr('Dupliquer', 'تكرار')} onClick={() => open({ ...product, id: undefined, slug: `${product.slug.slice(0, 80).replace(/-+$/g, '')}-copie-${crypto.randomUUID().slice(0, 6)}`, enabled: false })}><Copy size={16} /></button><button type="button" className="icon-button danger" title={tr('Supprimer', 'حذف')} aria-label={tr('Supprimer', 'حذف')} disabled={state.busy} onClick={() => void remove(product)}><Trash2 size={16} /></button></div></td>
      </tr>)}
    </tbody></table></div> : <Empty title={tr('Aucun produit', 'لا توجد منتجات')}>{tr('Ajoutez votre premier article pour démarrer la boutique.', 'أضف منتجك الأول لبدء المتجر.')}</Empty> : !remote.error ? <Loading /> : <button type="button" className="button secondary" onClick={remote.reload}>{tr('Réessayer', 'حاول مجدداً')}</button>}
  </div>
}
