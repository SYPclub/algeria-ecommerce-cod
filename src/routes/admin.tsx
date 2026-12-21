import { createFileRoute } from '@tanstack/react-router'
import { acceptInvite, handleAuthCallback, login, logout, requestPasswordRecovery, updateUser } from '@netlify/identity'
import { ArrowLeft, Box, ClipboardList, Globe2, ListChecks, LayoutTemplate, LockKeyhole, LogOut, Radio, Settings2, Truck } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { api, errorCode, storage } from '../catalog/browser.js'
import { Brand } from '../catalog/layout.js'
import type { PublicSettings } from '../catalog/loaders.js'
import type { Language } from '../catalog/model.js'
import { local } from '../catalog/model.js'
import { ProductsAdmin } from '../admin/products.js'
import { FunnelsAdmin } from '../admin/funnels.js'
import { OrdersAdmin } from '../admin/orders.js'
import { CheckoutBuilder } from '../admin/checkout-builder.js'
import { DeliveryAdmin, PixelAdmin, StoreAdmin } from '../admin/settings.js'
import { AdminLocale, Feedback, Loading, useAdmin, useRemote } from '../admin/shared.js'

type Mode = 'checking' | 'login' | 'forgot' | 'invite' | 'recovery' | 'forbidden' | 'ready'
type Area = 'products' | 'funnels' | 'orders' | 'checkout' | 'delivery' | 'pixel' | 'store'

export const Route = createFileRoute('/admin')({
  head: () => ({ meta: [{ title: 'Administration — Kanz' }, { name: 'robots', content: 'noindex, nofollow' }] }),
  headers: () => ({ 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow', 'Referrer-Policy': 'no-referrer' }),
  component: AdminPage,
})

function AdminPage() {
  const [language, setLanguage] = useState<Language>('fr')
  useEffect(() => { if (storage('local', 'kanz-admin-language') === 'ar') setLanguage('ar') }, [])
  const context = useMemo(() => ({ language, tr: (fr: string, ar: string) => local(language, fr, ar) }), [language])
  useEffect(() => {
    document.documentElement.lang = language
    document.documentElement.dir = language === 'ar' ? 'rtl' : 'ltr'
    return () => { document.documentElement.lang = 'fr'; document.documentElement.dir = 'ltr' }
  }, [language])
  return <AdminLocale.Provider value={context}><div dir={language === 'ar' ? 'rtl' : 'ltr'} lang={language} className="admin-shell"><AdminGate onLanguage={(value) => { storage('local', 'kanz-admin-language', value); setLanguage(value) }} /></div></AdminLocale.Provider>
}

function AdminGate({ onLanguage }: { onLanguage: (value: Language) => void }) {
  const { tr, language } = useAdmin()
  const [mode, setMode] = useState<Mode>('checking')
  const [token, setToken] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [message, setMessage] = useState(false)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let active = true
    const initialize = async () => {
      let callback
      try { callback = await handleAuthCallback() }
      catch { if (active) setError('callback') }
      if (!active) return
      if (callback?.type === 'invite' && callback.token) { setToken(callback.token); setMode('invite'); return }
      if (callback?.type === 'recovery') { setMode('recovery'); return }
      try {
        const session = await api<{ email: string }>('admin/session')
        if (active) { setEmail(session.email); setMode('ready') }
      } catch (failure) {
        if (active) {
          const code = errorCode(failure)
          setMode(code === 'admin_role' ? 'forbidden' : 'login')
          if (code !== 'admin_role' && code !== 'sign_in') setError('server')
        }
      }
    }
    void initialize()
    return () => { active = false }
  }, [])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    setBusy(true); setError(''); setMessage(false)
    try {
      if (mode === 'forgot') { await requestPasswordRecovery(email.trim()); setMessage(true); return }
      if (mode === 'invite') { await acceptInvite(token, password); setToken('') }
      else if (mode === 'recovery') await updateUser({ password })
      else await login(email.trim(), password)
      setPassword('')
      window.location.replace('/admin')
    } catch {
      if (mode === 'forgot') setMessage(true)
      else setError(mode === 'login' ? 'login' : 'callback')
    } finally { setBusy(false) }
  }

  async function signOut() {
    setBusy(true)
    try { await logout(); window.location.replace('/admin') }
    catch { setError('server'); setBusy(false) }
  }

  const languageButton = <button type="button" className="language-button" onClick={() => onLanguage(language === 'ar' ? 'fr' : 'ar')}><Globe2 size={17} />{language === 'ar' ? 'FR' : 'العربية'}</button>

  if (mode === 'ready') return <Dashboard email={email} onLogout={() => void signOut()} languageButton={languageButton} error={error} />
  return <main className="login-page">
    <div className="login-top"><Brand />{languageButton}</div>
    <div className="login-box">
      <span className="benefit-icon"><LockKeyhole size={24} /></span>
      <h1>{mode === 'invite' || mode === 'recovery' ? tr('Définir le mot de passe', 'تعيين كلمة المرور') : mode === 'forgot' ? tr('Mot de passe oublié', 'نسيت كلمة المرور') : tr('Administration', 'الإدارة')}</h1>
      {mode === 'checking' ? <Loading /> : mode === 'forbidden' ? <>
        <p role="alert">{tr('Ce compte ne possède pas le rôle administrateur.', 'هذا الحساب لا يملك صلاحية الإدارة.')}</p>
        <button type="button" className="button secondary" disabled={busy} onClick={() => void signOut()}>{tr('Se déconnecter', 'تسجيل الخروج')}</button>
      </> : <>
        <p>{tr('Espace réservé à l’équipe de la boutique.', 'مساحة مخصصة لفريق المتجر.')}</p>
        {error && <p className="notice error" role="alert">{error === 'login' ? tr('Adresse e-mail ou mot de passe incorrect, ou compte indisponible.', 'البريد الإلكتروني أو كلمة المرور غير صحيحة، أو الحساب غير متاح.') : error === 'callback' ? tr('Le lien a expiré ou le mot de passe n’a pas pu être enregistré.', 'انتهت صلاحية الرابط أو تعذر حفظ كلمة المرور.') : tr('Connexion indisponible. Réessayez.', 'تسجيل الدخول غير متاح. حاول مجدداً.')}</p>}
        {message && <p className="notice success" role="status">{tr('Si un compte correspond, un lien de réinitialisation sera envoyé.', 'إذا وُجد حساب مطابق، فسيُرسل رابط إعادة التعيين.')}</p>}
        <form className="login-form" onSubmit={submit}>
          {(mode === 'login' || mode === 'forgot') && <label>{tr('Adresse e-mail', 'البريد الإلكتروني')}<input type="email" dir="ltr" required autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} /></label>}
          {mode !== 'forgot' && <label>{tr('Mot de passe', 'كلمة المرور')}<input type="password" required minLength={mode === 'login' ? undefined : 8} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} value={password} onChange={(event) => setPassword(event.target.value)} /></label>}
          <button className="button primary" type="submit" disabled={busy}>{busy ? tr('Patientez…', 'انتظر…') : mode === 'forgot' ? tr('Envoyer un lien', 'إرسال رابط') : mode === 'login' ? tr('Se connecter', 'تسجيل الدخول') : tr('Enregistrer le mot de passe', 'حفظ كلمة المرور')}</button>
        </form>
        {(mode === 'login' || mode === 'forgot') && <button type="button" className="text-button" onClick={() => { setMode(mode === 'forgot' ? 'login' : 'forgot'); setError(''); setMessage(false); setPassword('') }}>{mode === 'forgot' ? tr('Retour à la connexion', 'العودة لتسجيل الدخول') : tr('Mot de passe oublié ?', 'نسيت كلمة المرور؟')}</button>}
      </>}
      <a href="/" className="login-back"><ArrowLeft size={15} />{tr('Retour à la boutique', 'العودة إلى المتجر')}</a>
    </div>
  </main>
}

function Dashboard({ email, onLogout, languageButton, error }: { email: string; onLogout: () => void; languageButton: ReactNode; error: string }) {
  const { tr } = useAdmin()
  const [area, setArea] = useState<Area>('products')
  const remote = useRemote<PublicSettings>('admin/settings')
  const [updates, setUpdates] = useState<Partial<PublicSettings>>({})
  const config = remote.data ? { ...remote.data, ...updates } : null
  const tabs = [
    { id: 'products', title: tr('Produits', 'المنتجات'), icon: Box },
    { id: 'funnels', title: tr('Pages de vente', 'صفحات البيع'), icon: LayoutTemplate },
    { id: 'orders', title: tr('Commandes', 'الطلبات'), icon: ClipboardList },
    { id: 'checkout', title: tr('Formulaire de commande', 'استمارة الطلب'), icon: ListChecks },
    { id: 'delivery', title: tr('COD et livraison', 'الدفع عند الاستلام والتوصيل'), icon: Truck },
    { id: 'pixel', title: 'Meta Pixel', icon: Radio },
    { id: 'store', title: tr('Paramètres boutique', 'إعدادات المتجر'), icon: Settings2 },
  ] as const

  return <div className="admin-layout">
    <aside className="admin-sidebar"><Brand name={config?.store.name} logo={config?.store.logo} /><span className="admin-section-caption">{tr('Espace de gestion', 'مساحة الإدارة')}</span>
      <nav aria-label={tr('Sections d’administration', 'أقسام الإدارة')}>{tabs.map(({ id, title, icon: Icon }) => <button type="button" key={id} className={area === id ? 'selected' : ''} aria-current={area === id ? 'page' : undefined} onClick={() => setArea(id)}><Icon size={19} /><span>{title}</span></button>)}</nav>
    </aside>
    <div className="admin-main"><header className="admin-top"><h1>{tabs.find((tab) => tab.id === area)?.title}</h1><div className="admin-user"><span dir="ltr">{email}</span>{languageButton}<button className="icon-button" type="button" title={tr('Se déconnecter', 'تسجيل الخروج')} aria-label={tr('Se déconnecter', 'تسجيل الخروج')} onClick={onLogout}><LogOut size={19} /></button></div></header>
      <main className="admin-content"><Feedback error={error || remote.error} />
        {config ? <>
          {area === 'products' && <ProductsAdmin config={config} />}
          {area === 'funnels' && <FunnelsAdmin config={config} />}
          {area === 'orders' && <OrdersAdmin config={config} />}
          {area === 'checkout' && <CheckoutBuilder config={config} onSaved={(checkout) => setUpdates((current) => ({ ...current, checkout }))} />}
          {area === 'delivery' && <DeliveryAdmin config={config} onSaved={(delivery) => setUpdates((current) => ({ ...current, delivery }))} />}
          {area === 'pixel' && <PixelAdmin value={config.pixel} onSaved={(pixel) => setUpdates((current) => ({ ...current, pixel }))} />}
          {area === 'store' && <StoreAdmin value={config.store} onSaved={(store) => setUpdates((current) => ({ ...current, store }))} />}
        </> : remote.error ? <button type="button" className="button secondary" onClick={remote.reload}>{tr('Réessayer', 'حاول مجدداً')}</button> : <Loading />}
      </main>
    </div>
  </div>
}
