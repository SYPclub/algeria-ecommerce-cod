import { AlertCircle, Check, ImagePlus, X } from 'lucide-react'
import { createContext, useContext, useEffect, useState } from 'react'
import type { ChangeEvent, ReactNode } from 'react'
import { api, errorCode } from '../catalog/browser.js'
import type { Language } from '../catalog/model.js'

export const AdminLocale = createContext({ language: 'fr' as Language, tr: (fr: string, _ar: string) => fr })
export const useAdmin = () => useContext(AdminLocale)

export function useRemote<Value>(path: string) {
  const [state, setState] = useState<{ path: string; data?: Value; error?: string }>({ path })
  const [revision, setRevision] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    api<Value>(path, { signal: controller.signal }).then((data) => {
      if (!controller.signal.aborted) setState({ path, data })
    }).catch((failure) => {
      if (!controller.signal.aborted) setState({ path, error: errorCode(failure) })
    })
    return () => controller.abort()
  }, [path, revision])
  return { ...(state.path === path ? state : { path }), reload: () => { setState({ path }); setRevision((count) => count + 1) } }
}

export function Feedback({ error, success }: { error?: string; success?: string }) {
  const { tr } = useAdmin()
  const messages: Record<string, string> = {
    sign_in: tr('Votre session a expiré. Reconnectez-vous.', 'انتهت الجلسة. سجّل الدخول من جديد.'),
    slug_taken: tr('Cette adresse est déjà utilisée.', 'هذا الرابط مستخدم بالفعل.'),
    original_price: tr('Le prix d’origine doit être supérieur au prix de vente.', 'يجب أن يكون السعر الأصلي أكبر من سعر البيع.'),
    field_variants: tr('Vérifiez les noms des groupes et des options ainsi que les suppléments en DA.', 'تحقق من أسماء المجموعات والخيارات والزيادات بالدينار.'),
    variant_csv: tr('CSV invalide. Utilisez le fichier exemple et vérifiez les colonnes, les groupes et les suppléments en DA entiers.', 'ملف CSV غير صالح. استخدم الملف النموذجي وتحقق من الأعمدة والمجموعات والزيادات بأعداد صحيحة.'),
    variant_limit: tr('Un produit peut avoir au maximum 10 groupes de variantes. Retirez des groupes ou choisissez de les remplacer.', 'يمكن أن يضم المنتج 10 مجموعات كحد أقصى. احذف بعض المجموعات أو اختر استبدالها.'),
    product_missing: tr('Le produit associé est introuvable.', 'المنتج المرتبط غير موجود.'),
    image_type: tr('Choisissez une image JPG, PNG ou WebP valide.', 'اختر صورة JPG أو PNG أو WebP صالحة.'),
    image_size: tr('Cette image est trop grande (4 Mo maximum après optimisation).', 'الصورة كبيرة جداً (4 ميغابايت كحد أقصى بعد التحسين).'),
    pixel_id: tr('Indiquez un identifiant Meta Pixel avant d’activer le suivi.', 'أدخل معرّف ميتا بيكسل قبل تفعيل التتبع.'),
    video_url: tr('Utilisez une URL YouTube, .mp4 ou .webm en HTTPS.', 'استخدم رابط YouTube أو ‎.mp4 أو ‎.webm عبر HTTPS.'),
    location: tr('Choisissez une commune de la wilaya sélectionnée.', 'اختر بلدية تابعة للولاية المحددة.'),
    delivery: tr('Aucun tarif de livraison ne correspond à cette sélection.', 'لا توجد تعرفة توصيل لهذا الاختيار.'),
    phone: tr('Indiquez un numéro de mobile algérien valide.', 'أدخل رقم هاتف جزائرياً صالحاً.'),
    too_large: tr('Le contenu dépasse la taille autorisée.', 'يتجاوز المحتوى الحجم المسموح.'),
    address: tr('Indiquez une adresse de livraison complète.', 'أدخل عنوان توصيل كاملاً.'),
  }
  const invalid = error?.startsWith('field_')
  if (!error && !success) return null
  return <p className={`notice ${error ? 'error' : 'success'}`} role={error ? 'alert' : 'status'}>
    {error ? <AlertCircle size={17} /> : <Check size={17} />}
    {error ? messages[error] ?? (invalid ? tr('Vérifiez les champs du formulaire.', 'تحقق من حقول الاستمارة.') : tr('Impossible de terminer cette action. Réessayez.', 'تعذر إتمام العملية. حاول مجدداً.')) : success}
  </p>
}

export function Loading() {
  const { tr } = useAdmin()
  return <div className="admin-card admin-loading" role="status"><span /><span /><span /><span className="sr-only">{tr('Chargement…', 'جارٍ التحميل…')}</span></div>
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return <div className="admin-card admin-empty"><h3>{title}</h3>{children && <div>{children}</div>}</div>
}

export function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (checked: boolean) => void }) {
  return <label className="toggle"><input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} /><span>{label}</span></label>
}

export function nullableNumber(value: string) { return value === '' ? null : Number(value) }

export function slugify(value: string) {
  return value.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 100).replace(/-+$/g, '')
}

async function optimize(file: File) {
  if (!['image/webp', 'image/png', 'image/jpeg'].includes(file.type)) throw new Error('image_type')
  if (file.size > 30_000_000) throw new Error('image_size')
  const bitmap = await createImageBitmap(file)
  try {
    const factor = Math.min(1, 1800 / bitmap.width, 10_000 / bitmap.height, Math.sqrt(12_000_000 / (bitmap.width * bitmap.height)))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(bitmap.width * factor))
    canvas.height = Math.max(1, Math.round(bitmap.height * factor))
    const context = canvas.getContext('2d')
    if (!context) throw new Error('image_type')
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    let rendered = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/webp', .86))
    if (rendered && rendered.size > 4_000_000) rendered = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/webp', .66))
    if (!rendered) throw new Error('image_type')
    if (rendered.size > 4_000_000) throw new Error('image_size')
    return rendered
  } finally { bitmap.close() }
}

export function ImagePicker({ values, onChange, max = 1, onBusy }: {
  values: string[]; onChange: (value: string[]) => void; max?: number; onBusy?: (busy: boolean) => void
}) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const { tr } = useAdmin()

  async function upload(event: ChangeEvent<HTMLInputElement>) {
    const input = event.target
    const files = Array.from(input.files ?? []).slice(0, max === 1 ? 1 : max - values.length)
    input.value = ''
    if (!files.length) return
    setBusy(true); onBusy?.(true); setError('')
    const uploaded: string[] = []
    try {
      for (const file of files) {
        const image = await optimize(file)
        const result = await api<{ url: string }>('admin/upload', { method: 'POST', body: image, headers: { 'Content-Type': image.type } })
        uploaded.push(result.url)
      }
    } catch (failure) {
      const code = failure instanceof Error ? failure.message : ''
      setError(code === 'image_type' || code === 'image_size' ? code : errorCode(failure))
    } finally {
      if (uploaded.length) onChange(max === 1 ? uploaded : [...values, ...uploaded])
      setBusy(false); onBusy?.(false)
    }
  }

  return <div className="image-picker">
    {values.length > 0 && <div className="upload-grid">{values.map((value, index) => <div className="uploaded" key={`${value}-${index}`}><img src={value} alt={`${tr('Image', 'صورة')} ${index + 1}`} />
      <button type="button" disabled={busy} className="icon-button" aria-label={tr('Retirer l’image', 'إزالة الصورة')} onClick={() => onChange(values.filter((_, item) => item !== index))}><X size={15} /></button>
      {index > 0 && <button type="button" className="set-primary" disabled={busy} onClick={() => onChange([value, ...values.filter((_, item) => item !== index)])}>{tr('Principale', 'رئيسية')}</button>}
    </div>)}</div>}
    {(max === 1 || values.length < max) && <label className="upload-button"><ImagePlus size={19} /><span>{busy ? tr('Envoi…', 'جارٍ الرفع…') : values.length && max === 1 ? tr('Remplacer l’image', 'استبدال الصورة') : tr('Ajouter des images', 'إضافة صور')}</span><input className="sr-only" type="file" multiple={max > 1} accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={upload} /></label>}
    <Feedback error={error} />
  </div>
}
