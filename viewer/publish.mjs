import fs from 'node:fs'
import path from 'node:path'
import { parse } from 'smol-toml'
// Copy only resources reachable from the starter catalog.
fs.rmSync('docs/basic', { recursive: true, force: true })
function copy(file) {
  if (!/^(catalog\.(json|toml)|(collections|examples|schema|assets)\/[\w.-]+)$/.test(file)) throw Error(file)
  fs.mkdirSync(path.dirname('docs/basic/' + file), { recursive: true })
  fs.copyFileSync(file, 'docs/basic/' + file)
}
for (const file of ['catalog.json', 'catalog.toml', 'schema/catalog.schema.json']) copy(file)
for (const { path: file } of JSON.parse(fs.readFileSync('catalog.json')).collections) {
  copy(file)
  const raw = fs.readFileSync(file, 'utf8')
  const data = file.endsWith('.toml') ? parse(raw) : JSON.parse(raw)
  for (const item of data.items)
    for (const obj of [item, ...(item.variants || [])]) {
      for (const asset of [obj.model, ...Object.values(obj.textures || {})]) {
        if (asset?.contentUrl && !/^(https:|data:)/.test(asset.contentUrl))
          copy(path.join(path.dirname(file), asset.contentUrl))
      }
    }
}
fs.writeFileSync(
  'docs/LICENSES.txt',
  ['three', 'smol-toml']
    .map((m) => m + '\n' + fs.readFileSync('node_modules/' + m + '/LICENSE', 'utf8'))
    .join('\n'),
)
