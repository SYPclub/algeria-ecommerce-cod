import { Copy, Download, Plus, Trash2, Upload } from 'lucide-react'
import { useRef, useState } from 'react'
import type { ChangeEvent } from 'react'
import type { Product, VariantGroup, VariantOption } from '../catalog/model.js'
import { variantGroups } from '../catalog/variant-schema.js'
import { maxSurcharge, maxVariantGroups, maxVariantOptions } from '../catalog/variants.js'
import { Feedback, Toggle, useAdmin } from './shared.js'
import { copyVariants, exportVariantCsv, importVariantCsv, maxVariantCsvBytes } from './variant-csv.js'

const newOption = (): VariantOption => ({ id: crypto.randomUUID(), name: '', nameAr: '', surcharge: 0 })

export function ProductVariants({ groups, sources, disabled, onChange, onBusy }: {
  groups: VariantGroup[]; sources: Product[]; disabled: boolean; onChange: (groups: VariantGroup[]) => void; onBusy: (busy: boolean) => void
}) {
  const { tr } = useAdmin()
  const input = useRef<HTMLInputElement>(null)
  const [mode, setMode] = useState<'append' | 'replace'>('append')
  const [sourceId, setSourceId] = useState('')
  const [reading, setReading] = useState(false)
  const [feedback, setFeedback] = useState({ error: '', success: '' })
  const source = sources.find((product) => product.id === sourceId)

  function edit(next: VariantGroup[]) {
    setFeedback({ error: '', success: '' })
    onChange(next)
  }

  function updateGroup(id: string, changes: Partial<VariantGroup>) {
    edit(groups.map((group) => group.id === id ? { ...group, ...changes } : group))
  }

  function updateOption(group: VariantGroup, id: string, changes: Partial<VariantOption>) {
    updateGroup(group.id, { options: group.options.map((option) => option.id === id ? { ...option, ...changes } : option) })
  }

  function apply(incoming: VariantGroup[]) {
    const next = mode === 'replace' ? incoming : [...groups, ...incoming]
    if (next.length > maxVariantGroups) { setFeedback({ error: 'variant_limit', success: '' }); return }
    onChange(next)
    setFeedback({ error: '', success: tr('Variantes chargées dans le brouillon. Enregistrez le produit pour les appliquer.', 'تم تحميل الخيارات في المسودة. احفظ المنتج لتطبيقها.') })
  }

  async function upload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setReading(true); onBusy(true)
    try {
      if (file.size > maxVariantCsvBytes) { setFeedback({ error: 'too_large', success: '' }); return }
      apply(importVariantCsv(await file.text()))
    } catch { setFeedback({ error: 'variant_csv', success: '' }) }
    finally { setReading(false); onBusy(false) }
  }

  function download() {
    const result = variantGroups.safeParse(groups)
    if (!result.success) { setFeedback({ error: 'field_variants', success: '' }); return }
    const url = URL.createObjectURL(new Blob([exportVariantCsv(result.data)], { type: 'text/csv;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url; link.download = 'variantes.csv'; link.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    setFeedback({ error: '', success: '' })
  }

  return <fieldset className="variant-editor" disabled={disabled || reading}>
    <legend>{tr('Variantes', 'خيارات المنتج')}</legend>
    <div className="variant-editor-body">
      <p>{tr('Créez des groupes comme Taille ou Couleur. Le client choisit une option par groupe. Les suppléments actifs s’additionnent.', 'أنشئ مجموعات مثل المقاس أو اللون. يختار العميل خياراً واحداً من كل مجموعة، وتُجمع الزيادات المفعّلة.')}</p>
      <div className="variant-transfer">
        <div className="fields">
          <label>{tr('Mode d’importation et de copie', 'طريقة الاستيراد والنسخ')}<select value={mode} onChange={(event) => setMode(event.target.value === 'replace' ? 'replace' : 'append')}><option value="append">{tr('Ajouter aux variantes actuelles', 'الإضافة إلى الخيارات الحالية')}</option><option value="replace">{tr('Remplacer toutes les variantes', 'استبدال كل الخيارات')}</option></select></label>
          <label>{tr('Copier depuis un produit', 'النسخ من منتج')}<select value={source?.id ?? ''} onChange={(event) => setSourceId(event.target.value)}><option value="">{tr('Sélectionner un produit', 'اختر منتجاً')}</option>{sources.map((product) => <option key={product.id} value={product.id}>{product.name}</option>)}</select></label>
        </div>
        <div className="variant-actions">
          <input ref={input} type="file" hidden accept=".csv,text/csv" onChange={(event) => void upload(event)} />
          <button type="button" className="button secondary small" onClick={() => input.current?.click()}><Upload size={16} />{tr('Importer', 'استيراد')}</button>
          <button type="button" className="button secondary small" disabled={!groups.length} onClick={download}><Download size={16} />{tr('Exporter', 'تصدير')}</button>
          <button type="button" className="button secondary small" disabled={!source} onClick={() => { if (source) apply(copyVariants(source.variants)) }}><Copy size={16} />{tr('Copier', 'نسخ')}</button>
          <a className="text-button" href="/exemple-variantes.csv" download>{tr('Télécharger un exemple CSV', 'تنزيل ملف CSV نموذجي')}</a>
        </div>
        <Feedback {...feedback} />
      </div>
      {groups.map((group, index) => <fieldset className="variant-group" key={group.id}>
        <legend>{tr('Groupe', 'مجموعة')} {index + 1}</legend>
        <div className="fields">
          <label>{tr('Nom du groupe', 'اسم المجموعة')}<input required maxLength={48} value={group.name} onChange={(event) => updateGroup(group.id, { name: event.target.value })} placeholder={tr('Ex. Taille', 'مثلاً: المقاس')} /></label>
          <label>{tr('Nom du groupe (arabe, facultatif)', 'اسم المجموعة (عربي، اختياري)')}<input dir="rtl" maxLength={48} value={group.nameAr} onChange={(event) => updateGroup(group.id, { nameAr: event.target.value })} /></label>
        </div>
        <div className="variant-actions variant-group-tools"><Toggle label={tr('Avec prix', 'مع زيادة في السعر')} checked={group.priced} onChange={(priced) => updateGroup(group.id, { priced })} />
          <button type="button" className="button secondary small" onClick={() => edit(groups.filter((item) => item.id !== group.id))}><Trash2 size={15} />{tr('Supprimer le groupe', 'حذف المجموعة')}</button>
        </div>
        {group.options.map((option, optionIndex) => <div className="variant-option" key={option.id}>
          <label>{tr('Option', 'خيار')} {optionIndex + 1}<input required maxLength={48} value={option.name} onChange={(event) => updateOption(group, option.id, { name: event.target.value })} /></label>
          <label>{tr('Option en arabe (facultatif)', 'الخيار بالعربية (اختياري)')}<input dir="rtl" maxLength={48} value={option.nameAr} onChange={(event) => updateOption(group, option.id, { nameAr: event.target.value })} /></label>
          {group.priced && <label>{tr('Supplément (+ DA)', 'الزيادة (+ د.ج)')}<input type="number" required min={0} max={maxSurcharge} step={1} value={option.surcharge} onChange={(event) => updateOption(group, option.id, { surcharge: Number(event.target.value) })} /></label>}
          <button type="button" className="icon-button danger" disabled={group.options.length === 1} aria-label={`${tr('Supprimer l’option', 'حذف الخيار')} ${optionIndex + 1}`} onClick={() => updateGroup(group.id, { options: group.options.filter((item) => item.id !== option.id) })}><Trash2 size={16} /></button>
        </div>)}
        <button type="button" className="button secondary small" disabled={group.options.length >= maxVariantOptions} onClick={() => updateGroup(group.id, { options: [...group.options, newOption()] })}><Plus size={16} />{tr('Ajouter une option', 'إضافة خيار')}</button>
      </fieldset>)}
      <div><button type="button" className="button secondary small" disabled={groups.length >= maxVariantGroups} onClick={() => edit([...groups, { id: crypto.randomUUID(), name: '', nameAr: '', priced: false, options: [newOption()] }])}><Plus size={16} />{tr('Ajouter un groupe', 'إضافة مجموعة')}</button></div>
    </div>
  </fieldset>
}
