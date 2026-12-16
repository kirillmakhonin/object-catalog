// Node 18+, no dependencies. List the products in a JSON collection.
import {readFile} from 'node:fs/promises'
const collection=JSON.parse(await readFile(new URL('../collections/garage.json',import.meta.url),'utf8'))
for (const product of collection.items) {
  for (const variant of product.variants ?? [null]) {
    const model=variant?.model ?? product.model
    console.log(collection.id, product.id, variant?.id ?? 'base', model.contentUrl ?? 'inline')
  }
}
