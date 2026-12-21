import { writeFile } from 'node:fs/promises'

const revision = 'bcf3d8a729f4a80bf4f2975f93bc12619d434453'
const source = `https://raw.githubusercontent.com/djazairdev/wilayas/${revision}/data`

async function readCsv(name) {
  const response = await fetch(`${source}/${name}.csv`)
  if (!response.ok) throw new Error(`Unable to fetch the ${name} dataset`)
  const rows = (await response.text()).trim().split(/\r?\n/)
  const parse = (row) => Array.from(`${row},`.matchAll(/(?:"((?:[^"]|"")*)"|([^,]*)),/g), (match) => match[1]?.replaceAll('""', '"') ?? match[2])
  const keys = parse(rows.shift())
  return rows.map((row) => Object.fromEntries(parse(row).map((value, index) => [keys[index], value])))
}

const [wilayas, communes] = await Promise.all([readCsv('wilayas'), readCsv('communes')])
const compact = wilayas.map(({ code, name_fr, name_ar }) => [code, name_fr, name_ar,
  communes.filter((commune) => commune.wilaya === code).map((commune) => [commune.code, commune.name_fr, commune.name_ar]),
])
if (compact.length !== 69 || communes.length !== 1541 || new Set(communes.map(({ code }) => code)).size !== 1541 || compact.reduce((count, row) => count + row[3].length, 0) !== 1541 || compact.some((row) => !row[1] || !row[2] || !row[3].length || row[3].some((commune) => !commune[1] || !commune[2]))) {
  throw new Error('Unexpected geography dataset structure')
}
await writeFile(new URL('../src/server/geography.json', import.meta.url), `[\n${compact.map((row) => JSON.stringify(row)).join(',\n')}\n]\n`)
