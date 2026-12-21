import type { VariantGroup } from '../catalog/model.js'
import { variantGroups } from '../catalog/variant-schema.js'

const header = ['groupe_id', 'groupe', 'groupe_ar', 'avec_prix', 'option', 'option_ar', 'supplement_da']
const formula = /^[\s\uFEFF]*[=+@-]|^[\t\r\n]/
export const maxVariantCsvBytes = 300_000

function encodeName(value: string) {
  const safe = value.startsWith("'") || formula.test(value) ? `'${value}` : value
  return `"${safe.replaceAll('"', '""')}"`
}

const decodeName = (value: string) => value.startsWith("''") || (value.startsWith("'") && formula.test(value.slice(1))) ? value.slice(1) : value

export function exportVariantCsv(groups: VariantGroup[]) {
  const records = groups.flatMap((group, index) => group.options.map((option) => [
    index + 1, encodeName(group.name), encodeName(group.nameAr), group.priced ? 'oui' : 'non',
    encodeName(option.name), encodeName(option.nameAr), option.surcharge,
  ].join(',')))
  return `\uFEFF${[header.join(','), ...records].join('\r\n')}\r\n`
}

function csvRecords(csv: string) {
  const separator = csv.split(/\r?\n/, 1)[0].includes(';') ? ';' : ','
  const cell = separator === ';' ? /"((?:[^"]|"")*)"|([^";\r\n]*)/y : /"((?:[^"]|"")*)"|([^",\r\n]*)/y
  const records: string[][] = []
  let row: string[] = []
  for (let start = 0; start <= csv.length;) {
    cell.lastIndex = start
    const match = cell.exec(csv)
    if (!match) throw new Error('variant_csv')
    row.push(match[1]?.replaceAll('""', '"') ?? match[2])
    const offset = cell.lastIndex
    if (csv[offset] === separator) { start = offset + 1; continue }
    if (row.some((value) => value.trim())) records.push(row)
    row = []
    if (offset === csv.length) break
    if (csv[offset] !== '\r' && csv[offset] !== '\n') throw new Error('variant_csv')
    start = offset + (csv.slice(offset, offset + 2) === '\r\n' ? 2 : 1)
  }
  return records
}

export function importVariantCsv(text: string): VariantGroup[] {
  const [columns, ...rows] = csvRecords(text.replace(/^\uFEFF/, ''))
  if (!columns || columns.map((column) => column.trim()).join(',') !== header.join(',') || !rows.length) throw new Error('variant_csv')
  const groups = new Map<string, VariantGroup>()
  for (const row of rows) {
    if (row.length !== header.length) throw new Error('variant_csv')
    const [key, groupName, groupAr, flag, optionName, optionAr, amount] = row.map((value) => value.trim())
    const boolean = flag.toLowerCase()
    if (!/^[1-9]\d{0,5}$/.test(key) || !['oui', 'non', 'true', 'false', '1', '0'].includes(boolean) || !/^\d*$/.test(amount)) throw new Error('variant_csv')
    const priced = ['oui', 'true', '1'].includes(boolean)
    const name = decodeName(groupName)
    const nameAr = decodeName(groupAr)
    let group = groups.get(key)
    if (!group) {
      group = { id: crypto.randomUUID(), name, nameAr, priced, options: [] }
      groups.set(key, group)
    } else if (group.name !== name || group.nameAr !== nameAr || group.priced !== priced) throw new Error('variant_csv')
    group.options.push({ id: crypto.randomUUID(), name: decodeName(optionName), nameAr: decodeName(optionAr), surcharge: Number(amount) })
  }
  const result = variantGroups.safeParse([...groups.values()])
  if (!result.success) throw new Error('variant_csv')
  return result.data
}

export function copyVariants(groups: VariantGroup[]) {
  return groups.map((group) => ({ ...group, id: crypto.randomUUID(), options: group.options.map((option) => ({ ...option, id: crypto.randomUUID() })) }))
}
