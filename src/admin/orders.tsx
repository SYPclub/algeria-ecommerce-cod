import { Download, Pencil, Search } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { api, errorCode, payload } from '../catalog/browser.js'
import type { PublicSettings } from '../catalog/loaders.js'
import type { Method, Order, Place, Status } from '../catalog/model.js'
import { priceLabel, statuses } from '../catalog/model.js'
import { orderVariantLabels } from '../catalog/variants.js'
import { Empty, Feedback, Loading, useAdmin, useRemote } from './shared.js'

export function OrdersAdmin({ config }: { config: PublicSettings }) {
  const { tr, language } = useAdmin()
  const [search, setSearch] = useState('')
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(0)
  const [draft, setDraft] = useState<Order | null>(null)
  const [state, setState] = useState({ busy: false, error: '', success: '' })
  const remote = useRemote<{ orders: Order[]; more: boolean }>(`admin/orders?page=${page}&q=${encodeURIComponent(query)}`)
  const path = `communes/${draft?.wilaya || '00'}`
  const [places, setPlaces] = useState<{ path: string; data: Place[]; error: string }>({ path: '', data: [], error: '' })
  const [revision, setRevision] = useState(0)
  const labels: Record<Status, string> = { new: tr('Nouvelle', 'جديد'), confirmed: tr('Confirmée', 'مؤكد'), shipped: tr('Expédiée', 'مشحون'), delivered: tr('Livrée', 'تم التوصيل'), cancelled: tr('Annulée', 'ملغى'), returned: tr('Retournée', 'مرتجع') }
  const methodLabel = (method: Method) => method === 'home' ? tr('Domicile', 'المنزل') : 'Stop Desk'
  const update = <Key extends keyof Order>(key: Key, value: Order[Key]) => setDraft((current) => current ? { ...current, [key]: value } : current)
  const loaded = places.path === path
  const draftVariants = draft ? orderVariantLabels(draft, language) : []

  useEffect(() => {
    if (path.endsWith('/00')) return
    const controller = new AbortController()
    api<Place[]>(path, { signal: controller.signal }).then((data) => {
      if (!controller.signal.aborted) setPlaces({ path, data, error: '' })
    }).catch((failure) => { if (!controller.signal.aborted) setPlaces({ path, data: [], error: errorCode(failure) }) })
    return () => controller.abort()
  }, [path, revision])

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!draft || state.busy) return
    setState({ busy: true, error: '', success: '' })
    try {
      await api(`admin/orders/${draft.id}`, payload('PUT', draft)); setDraft(null); remote.reload()
      setState({ busy: false, error: '', success: tr('Commande mise à jour.', 'تم تحديث الطلب.') })
    } catch (failure) { setState({ busy: false, error: errorCode(failure), success: '' }) }
  }

  return <div className="admin-stack">
    <div className="admin-actions"><form className="search-form" onSubmit={(event) => { event.preventDefault(); setPage(0); setQuery(search.trim()) }}><input type="search" aria-label={tr('Rechercher des commandes', 'البحث عن الطلبات')} placeholder={tr('Nom, téléphone, produit…', 'الاسم، الهاتف، المنتج…')} maxLength={120} value={search} onChange={(event) => { setSearch(event.target.value); if (!event.target.value) { setQuery(''); setPage(0) } }} /><button type="submit" className="icon-button" aria-label={tr('Rechercher', 'بحث')}><Search size={18} /></button></form>
      <a className="button secondary small" href={`/api/admin/orders/export?q=${encodeURIComponent(query)}`} download><Download size={16} />{tr('Exporter en CSV', 'تصدير CSV')}</a></div>
    <Feedback error={state.error || remote.error} success={state.success} />
    {draft && <form className="admin-card admin-form" onSubmit={save}>
      <h3>{tr('Commande', 'الطلب')} <bdi>{draft.id.slice(0, 8).toUpperCase()}</bdi> · {draft.productName}</h3>
      <div className="fields">
        <label>{tr('Statut', 'الحالة')}<select value={draft.status} onChange={(event) => update('status', event.target.value as Status)}>{statuses.map((status) => <option value={status} key={status}>{labels[status]}</option>)}</select></label>
        <label>{tr('Quantité', 'الكمية')}<input type="number" min={1} max={30} required value={draft.quantity || ''} onChange={(event) => update('quantity', Number(event.target.value))} /></label>
        <label>{tr('Nom complet', 'الاسم الكامل')}<input required minLength={2} maxLength={100} value={draft.name} onChange={(event) => update('name', event.target.value)} /></label>
        <label>{tr('Téléphone', 'الهاتف')}<input type="tel" dir="ltr" required maxLength={35} value={draft.phone} onChange={(event) => update('phone', event.target.value)} /></label>
        <label>{tr('Wilaya', 'الولاية')}<select value={draft.wilaya} onChange={(event) => { const wilaya = event.target.value; setDraft((current) => current ? { ...current, wilaya, commune: '' } : current) }}>{config.wilayas.map((row) => <option value={row.code} key={row.code}>{row[language]}</option>)}</select></label>
        <label>{tr('Commune', 'البلدية')}<select required value={draft.commune} disabled={!loaded || !!places.error} onChange={(event) => update('commune', event.target.value)}><option value="">—</option>{(loaded ? places.data : []).map((row) => <option key={row.code} value={row.code}>{row[language]}</option>)}</select>{loaded && places.error && <button type="button" className="text-button" onClick={() => setRevision((value) => value + 1)}>{tr('Réessayer', 'حاول مجدداً')}</button>}</label>
        <label>{tr('Mode de livraison', 'طريقة التوصيل')}<select value={draft.method} onChange={(event) => update('method', event.target.value as Method)}><option value="home">{methodLabel('home')}</option><option value="desk">{methodLabel('desk')}</option></select></label>
        {draft.method === 'home' && <label>{tr('Adresse', 'العنوان')}<input required minLength={4} maxLength={250} value={draft.address} onChange={(event) => update('address', event.target.value)} /></label>}
        {draftVariants.length > 0 && <div className="span-all field-block"><strong>{tr('Variantes commandées', 'الخيارات المطلوبة')}</strong><span>{draftVariants.join(' · ')}</span></div>}
      </div>
      <div className="edit-actions"><button type="submit" className="button primary" disabled={state.busy || !draft.commune}>{tr('Enregistrer', 'حفظ')}</button><button type="button" className="button secondary" disabled={state.busy} onClick={() => setDraft(null)}>{tr('Fermer', 'إغلاق')}</button></div>
    </form>}
    {remote.data ? remote.data.orders.length ? <>
      <div className="admin-card table-wrap"><table className="admin-table orders-table"><thead><tr>{[tr('Commande', 'الطلب'), tr('Date', 'التاريخ'), tr('Client', 'العميل'), tr('Téléphone', 'الهاتف'), tr('Produit', 'المنتج'), tr('Qté', 'الكمية'), tr('Wilaya / Commune', 'الولاية / البلدية'), tr('Adresse', 'العنوان'), tr('Mode', 'الطريقة'), tr('Livraison', 'التوصيل'), tr('Total', 'الإجمالي'), tr('Statut', 'الحالة'), tr('Modifier', 'تعديل')].map((name) => <th key={name}>{name}</th>)}</tr></thead><tbody>
        {remote.data.orders.map((order) => <tr key={order.id}><td dir="ltr" title={order.id}>{order.id.slice(0, 8).toUpperCase()}</td><td>{new Intl.DateTimeFormat(language === 'ar' ? 'ar-DZ' : 'fr-DZ', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Africa/Algiers' }).format(new Date(order.createdAt))}</td><td>{order.name}</td><td dir="ltr">{order.phone}</td><td>{order.productName}{orderVariantLabels(order, language).map((label, index) => <small key={index}>{label}</small>)}</td><td>{order.quantity}</td><td>{order.wilayaName}<small>{order.communeName}</small></td><td>{order.address || '—'}</td><td>{methodLabel(order.method)}</td><td>{priceLabel(order.fee, language)}</td><td><strong>{priceLabel(order.total, language)}</strong></td><td><span className={`status ${order.status === 'delivered' ? 'active' : ''}`}>{labels[order.status]}</span></td><td><button className="icon-button" type="button" aria-label={tr('Modifier', 'تعديل')} onClick={() => { setDraft(order); setState({ busy: false, error: '', success: '' }); window.scrollTo({ top: 0, behavior: 'smooth' }) }}><Pencil size={16} /></button></td></tr>)}
      </tbody></table></div>
    </> : <Empty title={tr('Aucune commande', 'لا توجد طلبات')}>{tr('Les commandes reçues apparaissent ici.', 'تظهر الطلبات المستلمة هنا.')}</Empty> : !remote.error ? <Loading /> : <button type="button" className="button secondary" onClick={remote.reload}>{tr('Réessayer', 'حاول مجدداً')}</button>}
    {(page > 0 || remote.data?.more) && <div className="edit-actions"><button className="button secondary small" type="button" disabled={page === 0} onClick={() => setPage((value) => value - 1)}>{tr('Précédent', 'السابق')}</button><span>{page + 1}</span><button className="button secondary small" type="button" disabled={!remote.data?.more} onClick={() => setPage((value) => value + 1)}>{tr('Suivant', 'التالي')}</button></div>}
  </div>
}
