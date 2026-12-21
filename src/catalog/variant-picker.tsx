import { useId, useState } from 'react'
import { useLocale } from './layout.js'
import { local } from './model.js'
import type { ChoiceStyle, Product, VariantGroup } from './model.js'
import { resolveVariants } from './variants.js'

export function useVariantSelection(product: Product) {
  const [selected, setSelected] = useState(new Map<string, string>())
  const choices = product.variants.flatMap((group) => {
    const optionId = selected.get(group.id)
    return optionId && group.options.some((option) => option.id === optionId) ? [{ groupId: group.id, optionId }] : []
  })
  const surcharge = resolveVariants(product.variants, choices, false)?.surcharge ?? 0
  return {
    choices, surcharge, unitPrice: product.price + surcharge, complete: choices.length === product.variants.length,
    choose: (groupId: string, optionId: string) => setSelected((current) => new Map(current).set(groupId, optionId)),
  }
}

export type VariantSelection = ReturnType<typeof useVariantSelection>

export function ChoiceField<Value extends string>({ label, style, value, options, onChange, placeholder, required, disabled }: {
  label: string; style: ChoiceStyle; value: Value | ''; options: { value: Value; label: string }[];
  onChange: (value: Value) => void; placeholder?: string; required?: boolean; disabled?: boolean;
}) {
  const id = useId()
  if (style === 'buttons') return <fieldset className="choice-field" disabled={disabled}>
    <legend>{label}</legend>
    <div className="choice-options">{options.map((option) => <label key={option.value} className="choice-option">
      <input type="radio" className="sr-only" name={id} value={option.value} checked={value === option.value} required={required} onChange={() => onChange(option.value)} />
      <span>{option.label}</span>
    </label>)}</div>
  </fieldset>
  return <label>{label}<select required={required} disabled={disabled} value={value} onChange={(event) => {
    const option = options.find((item) => item.value === event.target.value)
    if (option) onChange(option.value)
  }}>
    {placeholder && <option value="" disabled>{placeholder}</option>}
    {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
  </select></label>
}

export function VariantPicker({ groups, selection, style, disabled }: { groups: VariantGroup[]; selection: VariantSelection; style: ChoiceStyle; disabled?: boolean }) {
  const { tr, language, money } = useLocale()
  return <>{groups.map((group) => <ChoiceField key={group.id} label={local(language, group.name, group.nameAr) || tr('Variante', 'خيار')}
    style={style} value={selection.choices.find(({ groupId }) => groupId === group.id)?.optionId ?? ''}
    onChange={(optionId) => selection.choose(group.id, optionId)} placeholder={tr('Choisir une option', 'اختر خياراً')} required disabled={disabled}
    options={group.options.map((option) => ({ value: option.id, label: local(language, option.name, option.nameAr) + (group.priced && option.surcharge > 0 ? ` (+${money(option.surcharge)})` : '') }))} />)}</>
}
