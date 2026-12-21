import { createFileRoute } from '@tanstack/react-router'
import { CheckCircle2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { thanksData } from '../catalog/loaders.js'
import { receiptKey } from '../catalog/checkout.js'
import { DirectionArrow, StoreError, StoreFrame, useLocale } from '../catalog/layout.js'
import { storage } from '../catalog/browser.js'
import type { Receipt } from '../catalog/model.js'
import { useTracking } from '../catalog/tracking.js'

export const Route = createFileRoute('/merci')({
  loader: () => thanksData(),
  errorComponent: () => <StoreError />,
  head: () => ({ meta: [{ title: 'Confirmation de commande — Kanz' }, { name: 'robots', content: 'noindex' }] }),
  component: ThanksPage,
})

function ThanksPage() {
  return <StoreFrame config={Route.useLoaderData()}><ReceiptView /></StoreFrame>
}

function ReceiptView() {
  const [receipt, setReceipt] = useState<Receipt | null | undefined>(undefined)
  const { tr, money } = useLocale()
  const tracking = useTracking()
  useEffect(() => {
    try { setReceipt(JSON.parse(storage('session', receiptKey) || 'null') as Receipt | null) }
    catch { setReceipt(null) }
  }, [])
  useEffect(() => { if (receipt) tracking.purchase(receipt) }, [receipt, tracking])
  return <main className="wrap simple-state receipt-page">
    {receipt === undefined ? <p>{tr('Chargement…', 'جارٍ التحميل…')}</p> : receipt ? <>
      <span className="benefit-icon"><CheckCircle2 size={27} /></span><h1>{tr('Merci pour votre commande.', 'شكراً على طلبك.')}</h1>
      <p>{tr('Votre commande a été reçue. Vous paierez à la livraison.', 'تم استلام طلبك. ستدفع عند الاستلام.')}</p>
      <dl><div><dt>{tr('Référence', 'المرجع')}</dt><dd dir="ltr">{receipt.id.slice(0, 8).toUpperCase()}</dd></div><div><dt>{tr('Total', 'الإجمالي')}</dt><dd>{money(receipt.total)}</dd></div></dl>
    </> : <><h1>{tr('Aucune confirmation à afficher', 'لا توجد عملية تأكيد لعرضها')}</h1><p>{tr('Cet écran affiche les commandes confirmées depuis ce navigateur.', 'تعرض هذه الصفحة الطلبات المؤكدة من هذا المتصفح.')}</p></>}
    <a className="button primary" href="/">{tr('Retour à la boutique', 'العودة إلى المتجر')}<DirectionArrow /></a>
  </main>
}
