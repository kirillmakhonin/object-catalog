# Object Catalog

**[Open the 3D catalog viewer](https://kirillmakhonin.github.io/object-catalog/)** · [View the Q5 models](https://kirillmakhonin.github.io/object-catalog/?catalog=basic%2Fcatalog.toml%23garage) · [Viewer guide](viewer/README.md)

A portable library of placeable 3D objects. Choose a product, select a variant, customize its materials and place it in a room. Each placed copy can have a different appearance and live state. All model files, textures and examples are in this repository.

**[Specification](SPEC.md) · [Schema for JSON and parsed TOML](schema/catalog.schema.json) · [Design](DESIGN.md) · [Authoring](AUTHORING.md)**

## Try it in Houseplan

Sign in with GitHub CLI on the machine running the editor. In **Furnish → Import URL**, paste one of these addresses. The editor reads GitHub repositories with the server's GitHub identity. The public Pages viewer requires no account. Keep credentials out of URLs.

```text
git+https://github.com/kirillmakhonin/object-catalog/catalog.json@v0.1.0
git+https://github.com/kirillmakhonin/object-catalog/catalog.toml@v0.1.0#home
git+https://github.com/kirillmakhonin/object-catalog/collections/garage.json@v0.1.0
git+https://github.com/kirillmakhonin/object-catalog/examples/book.toml@v0.1.0
```

The first address loads everything. Replace the tag with the full commit hash to reproduce an exact revision. Use [catalog.json](catalog.json) or its [TOML equivalent](catalog.toml). Use a fragment to download only the selected collection.

| Collection | What to try |
| --- | --- |
| [Home essentials](collections/home.json) | Reverse the pillow end, change the bedding texture, recolor the lamp base, toggle power, place the lamp on a shelf or marble table |
| [Garage](collections/garage.json) | Compare the Q5 SUV and Sportback meshes, paint tint and fuel state |
| [Small objects](examples/book.toml) | Copy a single TOML file with a complete inline GLB and place a book on any shelf |

## Check a checkout

Python 3.11+ and Node 18+ are sufficient for the examples. Only the full schema validator and tests require the Python dependency.

```sh
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python tools/validate.py
.venv/bin/python -m unittest discover -s tests
node examples/read.mjs
```

The two indexes each resolve to seven selectable products. [tools/catalog_v2.py](tools/catalog_v2.py) is a dependency-free reference reader. [examples/instance.json](examples/instance.json) shows scene data stored separately from product definitions.

This is a public draft. Release v0.1.0 implements wire version 2, following the earlier flat Houseplan v1 feed. The meshes are illustrative. Product names identify the references. The Audi SKUs are examples, and its geometry and dimensions are approximate. No manufacturer endorsement or license for redistribution is implied.
