# Publish a collection

1. Start with [home.json](collections/home.json) or the [inline TOML book](examples/book.toml). Assign a stable family ID. Use a new variant ID when a SKU or mesh changes.
2. Export static geometry to assets. Give adjustable materials stable names. Verify the original dimensions in metres. Use original or appropriately licensed files.
3. Add a collection entry to both indexes. Paths are relative to the file containing the reference. Reuse shared blobs.
4. Run the checks from the README and preview a draft using its full commit. Tag the tested revision. Never move a released tag.

For a schema-aware TOML editor put this directive on the first line of a document in collections or examples.

```toml
#:schema ../schema/catalog.schema.json
```

## Examples

A speaker finish can use two selectable texture IDs. Define the textures alongside the parameters in the product. Use a UV-mapped material called Cloth.

```toml
[items.textures]
linen = { contentUrl = "../assets/sand.png" }
ocean = { contentUrl = "../assets/sea.png" }

[[items.parameters]]
id = "finish"
type = "texture"
label = "Cloth"
property = "map"
target = "Cloth"
choices = ["linen", "ocean"]
default = "linen"
```

A sold model can inherit family dimensions or replace the complete dimensions object. See [the Audi family](collections/garage.json). Use the original manufacturer's product URL when known. Keep unknown values absent. Demo IDs are not retailer SKUs.

For an inline object, run this Python snippet at repository root. Paste the result into the item's model table in place of contentUrl. A few kilobytes work well. Prefer a path when larger or shared.

```python
import base64, hashlib, pathlib
raw = pathlib.Path("assets/lamp.glb").read_bytes()
print('base64 = "' + base64.b64encode(raw).decode() + '"')
print('sha256 = "' + hashlib.sha256(raw).hexdigest() + '"')
```

## Read from a different application

```python
from pathlib import Path
from tools.catalog_v2 import parse, expand
for family, variant, item in expand(parse(Path("collections/garage.json").read_bytes())):
    print(family, variant, item["dimensions"])
```

A JavaScript example is in [examples/read.mjs](examples/read.mjs). In other languages decode to ordinary maps and arrays, validate against the shared schema, resolve references and apply the semantic rules in the specification. Test implementations against both indexes and the invalid cases in tests.
