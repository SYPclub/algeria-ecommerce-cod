export type Language = 'fr' | 'ar'
export type Method = 'home' | 'desk'

export interface Store {
  name: string
  logo: string
  color: string
  phone: string
  whatsapp: string
  language: Language
}

export interface Pixel { id: string; enabled: boolean }

export const choiceStyles = ['dropdown', 'buttons'] as const
export type ChoiceStyle = typeof choiceStyles[number]

export interface CheckoutSettings {
  variants: ChoiceStyle
  method: ChoiceStyle
  quantity: boolean
  breakdown: boolean
}

export interface Rate { enabled: boolean; home: number | null; desk: number | null }

export interface Delivery {
  defaultPrice: number | null
  free: boolean
  desk: boolean
  rates: Record<string, Rate>
}

export interface Place { code: string; fr: string; ar: string }

export interface VariantOption { id: string; name: string; nameAr: string; surcharge: number }
export interface VariantGroup { id: string; name: string; nameAr: string; priced: boolean; options: VariantOption[] }
export interface VariantChoice { groupId: string; optionId: string }
export interface VariantSnapshot extends VariantChoice { group: string; groupAr: string; option: string; optionAr: string; surcharge: number }

export interface ProductInput {
  slug: string
  name: string
  nameAr: string
  description: string
  descriptionAr: string
  price: number
  originalPrice: number | null
  images: string[]
  variants: VariantGroup[]
  enabled: boolean
  freeShipping: boolean
}

export interface Product extends ProductInput { id: string }

export type SectionType = 'text' | 'image' | 'video' | 'button' | 'code'

export interface Section {
  id: string
  type: SectionType
  title: string
  text: string
  url: string
  html: string
  css: string
  js: string
  height: number
}

export interface FunnelInput {
  slug: string
  name: string
  nameAr: string
  productId: string
  published: boolean
  header: boolean
  footer: boolean
  sticky: boolean
  sections: Section[]
}

export interface Funnel extends FunnelInput { id: string }

export const statuses = ['new', 'confirmed', 'shipped', 'delivered', 'cancelled', 'returned'] as const
export type Status = typeof statuses[number]

export interface OrderDetails {
  name: string
  phone: string
  wilaya: string
  commune: string
  method: Method
  address: string
  quantity: number
  variants?: VariantSnapshot[]
  color?: string
  size?: string
}

export interface Order extends OrderDetails {
  id: string
  createdAt: string
  productId: string
  productName: string
  wilayaName: string
  communeName: string
  unitPrice: number
  fee: number
  total: number
  status: Status
}

export interface Receipt {
  id: string
  productId: string
  productName: string
  quantity: number
  total: number
}

export const defaultStore: Store = { name: 'Kanz', logo: '', color: '#23563d', phone: '', whatsapp: '', language: 'fr' }
export const defaultDelivery: Delivery = { defaultPrice: null, free: false, desk: false, rates: {} }
export const defaultPixel: Pixel = { id: '', enabled: false }
export const defaultCheckout: CheckoutSettings = { variants: 'buttons', method: 'buttons', quantity: true, breakdown: true }

export const defaultProduct: ProductInput = {
  slug: '', name: '', nameAr: '', description: '', descriptionAr: '', price: 0, originalPrice: null,
  images: [], variants: [], enabled: false, freeShipping: false,
}

export const defaultFunnel: FunnelInput = {
  slug: '', name: '', nameAr: '', productId: '', published: false, header: false, footer: false, sticky: true, sections: [],
}

export const normalizePhone = (value: string) => value
  .replace(/[٠-٩]/g, (char) => String(char.charCodeAt(0) - 0x660))
  .replace(/[۰-۹]/g, (char) => String(char.charCodeAt(0) - 0x6f0))
  .replace(/[\s().-]/g, '')
  .replace(/^(?:\+213|00213|213)/, '0')

export const validMobile = (phone: string) => /^0[567]\d{8}$/.test(normalizePhone(phone))
export const priceLabel = (value: number, language: Language) => `${new Intl.NumberFormat(language === 'ar' ? 'ar-DZ' : 'fr-DZ').format(value)} ${language === 'ar' ? 'د.ج' : 'DA'}`
export const local = (language: Language, french: string, arabic: string) => language === 'ar' && arabic ? arabic : french

export function feeFor(delivery: Delivery, product: Pick<ProductInput, 'freeShipping'>, wilaya: string, method: Method) {
  const rate = delivery.rates[wilaya]
  if (!rate?.enabled || (method === 'desk' && !delivery.desk)) return null
  if (delivery.free || product.freeShipping) return 0
  return rate[method] ?? delivery.defaultPrice
}

export const mediaPath = /^\/api\/media\/[a-f0-9-]{36}\.(?:webp|jpg|png)$/

export function videoSource(value: string): { type: 'youtube' | 'file'; url: string } | null {
  try {
    const url = new URL(value)
    if (url.protocol !== 'https:' || url.username || url.password) return null
    const host = url.hostname.replace(/^www\./, '')
    const id = host === 'youtu.be' ? url.pathname.slice(1) :
      host === 'youtube.com' || host === 'youtube-nocookie.com' ? url.searchParams.get('v') ?? url.pathname.match(/^\/(?:embed|shorts)\/([\w-]+)$/)?.[1] : null
    if (id && /^[\w-]{11}$/.test(id)) return { type: 'youtube', url: `https://www.youtube-nocookie.com/embed/${id}` }
    if (/\.(?:mp4|webm)$/i.test(url.pathname)) return { type: 'file', url: url.href }
  } catch { return null }
  return null
}
