import { ArrowDown, ArrowUp, Copy, Eye, GripVertical, Link2, Monitor, Pencil, Plus, Smartphone, Trash2 } from 'lucide-react'
import { useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { api, errorCode, payload } from '../catalog/browser.js'
import type { PublicSettings } from '../catalog/loaders.js'
import { defaultFunnel } from '../catalog/model.js'
import type { Funnel, FunnelInput, Product, Section, SectionType } from '../catalog/model.js'
import { FunnelPage } from '../catalog/pages.js'
import { Empty, Feedback, ImagePicker, Loading, Toggle, slugify, useAdmin, useRemote } from './shared.js'

type Draft = FunnelInput & { id?: string }
const sectionKinds: SectionType[] = ['text', 'image', 'video', 'button', 'code']

export function FunnelsAdmin({ config }: { config: PublicSettings }) {
  const { tr } = useAdmin()
  const remote = useRemote<Funnel[]>('admin/funnels')
  const products = useRemote<Product[]>('admin/products')
  const [draft, setDraft] = useState<Draft | null>(null)
  const [state, setState] = useState({ error: '', success: '', busy: false })
  const [kind, setKind] = useState<SectionType>('text')
  const [preview, setPreview] = useState<'mobile' | 'desktop' | ''>('')
  const [hover, setHover] = useState('')
  const [uploads, setUploads] = useState(0)
  const drag = useRef('')
  const product = products.data?.find((item) => item.id === draft?.productId)
  const kindLabel: Record<SectionType, string> = { text: tr('Texte', 'نص'), image: tr('Image', 'صورة'), video: tr('Vidéo', 'فيديو'), button: tr('Bouton Commander', 'زر الطلب'), code: tr('Code personnalisé', 'كود مخصص') }
  const update = <Key extends keyof Draft>(key: Key, value: Draft[Key]) => setDraft((current) => current ? { ...current, [key]: value } : current)

  function open(value: Draft) {
    setDraft(value); setPreview(''); setState({ error: '', success: '', busy: false })
  }

  function updateSection(id: string, patch: Partial<Section>) {
    setDraft((current) => current ? { ...current, sections: current.sections.map((section) => section.id === id ? { ...section, ...patch } : section) } : current)
  }

  function move(id: string, newIndex: number) {
    setDraft((current) => {
      if (!current || newIndex < 0 || newIndex >= current.sections.length) return current
      const oldIndex = current.sections.findIndex((section) => section.id === id)
      if (oldIndex < 0 || oldIndex === newIndex) return current
      const sections = [...current.sections]
      const [selection] = sections.splice(oldIndex, 1)
      sections.splice(newIndex, 0, selection)
      return { ...current, sections }
    })
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!draft || state.busy || uploads > 0) return
    setState({ error: '', success: '', busy: true })
    try {
      const saved = await api<Funnel>(`admin/funnels${draft.id ? `/${draft.id}` : ''}`, payload(draft.id ? 'PUT' : 'POST', draft))
      setDraft(saved); remote.reload(); setState({ error: '', success: tr('Page enregistrée.', 'تم حفظ الصفحة.'), busy: false })
    } catch (failure) { setState({ error: errorCode(failure), success: '', busy: false }) }
  }

  async function remove(funnel: Funnel) {
    if (state.busy || !window.confirm(tr(`Supprimer « ${funnel.name} » ?`, `حذف «${funnel.name}»؟`))) return
    setState({ error: '', success: '', busy: true })
    try { await api(`admin/funnels/${funnel.id}`, { method: 'DELETE' }); remote.reload(); setState({ error: '', success: tr('Page supprimée.', 'تم حذف الصفحة.'), busy: false }) }
    catch (failure) { setState({ error: errorCode(failure), success: '', busy: false }) }
  }

  async function copyLink(slug: string) {
    try {
      await navigator.clipboard.writeText(new URL(`/offres/${slug}`, location.origin).href)
      setState({ error: '', success: tr('Lien copié.', 'تم نسخ الرابط.'), busy: false })
    } catch { setState({ error: 'server', success: '', busy: false }) }
  }

  const enabledProduct = (id: string) => !!products.data?.some((item) => item.id === id && item.enabled)

  return <div className="admin-stack">
    <div className="admin-actions"><p>{tr('Créez des pages de vente dédiées à vos campagnes.', 'أنشئ صفحات بيع مخصصة لحملاتك.')}</p>
      {draft ? <button type="button" className="button secondary small" disabled={state.busy || uploads > 0} onClick={() => { setDraft(null); setState({ error: '', success: '', busy: false }) }}>{tr('Retour aux pages', 'العودة إلى الصفحات')}</button> : <button type="button" className="button primary small" disabled={!products.data?.length} onClick={() => open({ ...defaultFunnel, productId: products.data?.[0]?.id ?? '' })}><Plus size={17} />{tr('Nouvelle page', 'صفحة جديدة')}</button>}
    </div>
    <Feedback error={state.error || remote.error || products.error} success={state.success} />
    {draft ? <>
      <form className="admin-stack" onSubmit={save}>
        <div className="admin-card admin-form">
          <h3>{draft.id ? tr('Modifier la page', 'تعديل الصفحة') : tr('Nouvelle page', 'صفحة جديدة')}</h3>
          <div className="fields">
            <label>{tr('Titre (français)', 'العنوان (فرنسي)')}<input value={draft.name} required maxLength={140} onChange={(event) => {
              const name = event.target.value
              setDraft((current) => current ? { ...current, name, slug: !current.id && (!current.slug || current.slug === slugify(current.name)) ? slugify(name) : current.slug } : current)
            }} /></label>
            <label>{tr('Titre (arabe, facultatif)', 'العنوان (عربي، اختياري)')}<input dir="rtl" value={draft.nameAr} maxLength={140} onChange={(event) => update('nameAr', event.target.value)} /></label>
            <label>{tr('Adresse de la page', 'رابط الصفحة')}<div className="prefix-input" dir="ltr"><span>/offres/</span><input value={draft.slug} required pattern="[a-z0-9]+(?:-[a-z0-9]+)*" maxLength={100} onChange={(event) => update('slug', event.target.value)} placeholder="mon-offre" /></div></label>
            <label>{tr('Produit associé', 'المنتج المرتبط')}<select value={draft.productId} required onChange={(event) => update('productId', event.target.value)}><option value="">—</option>{products.data?.map((item) => <option key={item.id} value={item.id}>{item.name}{item.enabled ? '' : ` · ${tr('inactif', 'غير نشط')}`}</option>)}</select></label>
          </div>
          <div className="toggle-row">
            <Toggle label={tr('Page publiée', 'صفحة منشورة')} checked={draft.published} onChange={(value) => update('published', value)} />
            <Toggle label={tr('En-tête', 'رأس الصفحة')} checked={draft.header} onChange={(value) => update('header', value)} />
            <Toggle label={tr('Pied de page', 'تذييل الصفحة')} checked={draft.footer} onChange={(value) => update('footer', value)} />
            <Toggle label={tr('Bouton Commander fixe', 'زر طلب ثابت')} checked={draft.sticky} onChange={(value) => update('sticky', value)} />
          </div>
          {draft.published && !product?.enabled && <p className="notice">{tr('Activez le produit associé pour rendre cette page accessible.', 'فعّل المنتج المرتبط حتى تصبح الصفحة متاحة.')}</p>}
        </div>
        <div className="admin-card admin-form">
          <h3>{tr('Sections de la page', 'أقسام الصفحة')}</h3><p className="muted">{tr('Réordonnez les blocs par glisser-déposer ou avec les flèches. Le formulaire COD est ajouté automatiquement.', 'رتّب الأقسام بالسحب والإفلات أو بالأسهم. تُضاف استمارة الدفع عند الاستلام تلقائياً.')}</p>
          <div className="section-list">
            {draft.sections.map((section, index) => <div className={`builder-section ${hover === section.id ? 'drop-target' : ''}`} key={section.id}
              onDragOver={(event) => { if (drag.current) { event.preventDefault(); setHover(section.id) } }}
              onDrop={(event) => { event.preventDefault(); if (drag.current) move(drag.current, index); drag.current = ''; setHover('') }}>
              <div className="section-header"><span className="section-handle" draggable onDragStart={(event) => { drag.current = section.id; event.dataTransfer.setData('text/plain', section.id); event.dataTransfer.effectAllowed = 'move' }} onDragEnd={() => { drag.current = ''; setHover('') }} title={tr('Glisser pour réordonner', 'اسحب لإعادة الترتيب')}><GripVertical size={18} /></span><strong>{index + 1}. {kindLabel[section.type]}</strong>
                <div className="row-actions"><button className="icon-button" type="button" aria-label={tr('Monter', 'تحريك للأعلى')} disabled={index === 0} onClick={() => move(section.id, index - 1)}><ArrowUp size={15} /></button><button className="icon-button" type="button" aria-label={tr('Descendre', 'تحريك للأسفل')} disabled={index === draft.sections.length - 1} onClick={() => move(section.id, index + 1)}><ArrowDown size={15} /></button><button className="icon-button danger" type="button" aria-label={tr('Retirer', 'إزالة')} disabled={uploads > 0} onClick={() => update('sections', draft.sections.filter((item) => item.id !== section.id))}><Trash2 size={15} /></button></div>
              </div>
              <div className="section-fields">
                <label>{section.type === 'image' ? tr('Texte alternatif', 'وصف الصورة') : tr('Titre ou libellé', 'العنوان أو التسمية')}<input value={section.title} maxLength={160} onChange={(event) => updateSection(section.id, { title: event.target.value })} /></label>
                {section.type === 'text' && <label>{tr('Texte', 'النص')}<textarea rows={4} value={section.text} maxLength={12000} onChange={(event) => updateSection(section.id, { text: event.target.value })} /></label>}
                {section.type === 'image' && <ImagePicker values={section.url ? [section.url] : []} onBusy={(busy) => setUploads((count) => count + (busy ? 1 : -1))} onChange={(values) => updateSection(section.id, { url: values[0] ?? '' })} />}
                {section.type === 'video' && <label>{tr('Lien YouTube, MP4 ou WebM (HTTPS)', 'رابط YouTube أو MP4 أو WebM عبر HTTPS')}<input type="url" dir="ltr" value={section.url} maxLength={2048} onChange={(event) => updateSection(section.id, { url: event.target.value })} /></label>}
                {section.type === 'code' && <>
                  <p className="muted">{tr('Le code s’exécute à part et ne peut pas lire le formulaire ni les cookies de la boutique.', 'يُنفذ الكود في إطار معزول ولا يمكنه قراءة الاستمارة أو ملفات تعريف الارتباط الخاصة بالمتجر.')}</p>
                  {(['html', 'css', 'js'] as const).map((key) => <label key={key}>{key === 'js' ? 'JavaScript' : key.toUpperCase()}<textarea className="code-input" dir="ltr" spellCheck={false} rows={4} value={section[key]} maxLength={key === 'html' ? 24000 : 16000} onChange={(event) => updateSection(section.id, { [key]: event.target.value })} /></label>)}
                  <label>{tr('Hauteur (px)', 'الارتفاع (بكسل)')}<input type="number" min={100} max={4000} required value={section.height} onChange={(event) => updateSection(section.id, { height: Number(event.target.value) })} /></label>
                </>}
              </div>
            </div>)}
          </div>
          <div className="builder-add"><select aria-label={tr('Type de bloc', 'نوع القسم')} value={kind} onChange={(event) => setKind(event.target.value as SectionType)}>{sectionKinds.map((type) => <option key={type} value={type}>{kindLabel[type]}</option>)}</select><button type="button" className="button secondary small" disabled={draft.sections.length >= 40} onClick={() => update('sections', [...draft.sections, { id: crypto.randomUUID(), type: kind, title: '', text: '', url: '', html: '', css: '', js: '', height: 360 }])}><Plus size={16} />{tr('Ajouter une section', 'إضافة قسم')}</button></div>
        </div>
        <div className="edit-actions"><button type="submit" className="button primary" disabled={state.busy || uploads > 0}>{tr('Enregistrer', 'حفظ')}</button><button type="button" className="button secondary" disabled={!product} onClick={() => setPreview((value) => value ? '' : 'mobile')}><Eye size={17} />{preview ? tr('Fermer l’aperçu', 'إغلاق المعاينة') : tr('Aperçu', 'معاينة')}</button></div>
      </form>
      {preview && product && <div className="admin-card preview-card"><div className="preview-tools"><button type="button" className="icon-button" aria-pressed={preview === 'mobile'} aria-label={tr('Aperçu mobile', 'معاينة الهاتف')} onClick={() => setPreview('mobile')}><Smartphone size={18} /></button><button type="button" className="icon-button" aria-pressed={preview === 'desktop'} aria-label={tr('Aperçu ordinateur', 'معاينة الكمبيوتر')} onClick={() => setPreview('desktop')}><Monitor size={18} /></button></div>
        <div className={`preview-frame ${preview}`}><FunnelPage config={config} product={product} funnel={{ ...draft, name: draft.name || tr('Aperçu de la page', 'معاينة الصفحة'), id: draft.id ?? 'preview' }} preview /></div></div>}
    </> : remote.data ? remote.data.length ? <div className="admin-card table-wrap"><table className="admin-table"><thead><tr><th>{tr('Page', 'الصفحة')}</th><th>{tr('Produit', 'المنتج')}</th><th>{tr('État', 'الحالة')}</th><th>{tr('Actions', 'الإجراءات')}</th></tr></thead><tbody>{remote.data.map((funnel) => {
      const live = funnel.published && enabledProduct(funnel.productId)
      return <tr key={funnel.id}><td><strong>{funnel.name}</strong><small dir="ltr">/offres/{funnel.slug}</small></td><td>{products.data?.find((item) => item.id === funnel.productId)?.name ?? '—'}</td><td><span className={`status ${live ? 'active' : ''}`}>{live ? tr('Publiée', 'منشورة') : funnel.published ? tr('Produit inactif', 'المنتج غير نشط') : tr('Brouillon', 'مسودة')}</span></td>
        <td><div className="row-actions"><button type="button" className="icon-button" aria-label={tr('Modifier', 'تعديل')} onClick={() => open(funnel)}><Pencil size={16} /></button><button type="button" className="icon-button" aria-label={tr('Dupliquer', 'تكرار')} onClick={() => open({ ...funnel, id: undefined, slug: `${funnel.slug.slice(0, 80).replace(/-+$/g, '')}-copie-${crypto.randomUUID().slice(0, 6)}`, published: false, sections: funnel.sections.map((section) => ({ ...section, id: crypto.randomUUID() })) })}><Copy size={16} /></button>
          {live && <><a className="icon-button" href={`/offres/${funnel.slug}`} target="_blank" rel="noreferrer" aria-label={tr('Ouvrir', 'فتح')}><Eye size={16} /></a><button type="button" className="icon-button" aria-label={tr('Copier le lien', 'نسخ الرابط')} onClick={() => void copyLink(funnel.slug)}><Link2 size={16} /></button></>}
          <button type="button" className="icon-button danger" disabled={state.busy} aria-label={tr('Supprimer', 'حذف')} onClick={() => void remove(funnel)}><Trash2 size={16} /></button></div></td></tr>
    })}</tbody></table></div> : <Empty title={tr('Aucune page de vente', 'لا توجد صفحات بيع')}>{products.data?.length ? tr('Créez une première page dédiée à un produit.', 'أنشئ أول صفحة مخصصة لمنتج.') : tr('Ajoutez un produit avant de créer une page de vente.', 'أضف منتجاً قبل إنشاء صفحة بيع.')}</Empty> : !remote.error ? <Loading /> : <button className="button secondary" type="button" onClick={remote.reload}>{tr('Réessayer', 'حاول مجدداً')}</button>}
  </div>
}
