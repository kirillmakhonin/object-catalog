# Object Catalog wire format 2

Draft release v0.1.0. MUST denotes a requirement for conforming data. SHOULD denotes a recommendation. The [schema](schema/catalog.schema.json) defines structural constraints. The following semantic rules also apply.

## 1. Encoding and identification

Documents MUST be UTF-8 JSON objects or [TOML 1.0](https://toml.io/en/v1.0.0) tables. Use unique keys and finite numbers. Omit absent fields. Do not use dates, nulls, infinities or NaNs. Parse TOML to native maps and arrays, then validate the identical tree with [JSON Schema 2020-12](https://json-schema.org/draft/2020-12). Both forms use version 2 and the same case-sensitive keys. Unknown fields are rejected. Schema-aware TOML tools can use the comment in [the authoring guide](AUTHORING.md).

IDs match `^[a-z][a-z0-9_-]{0,63}$`. Avoid constructor and prototype. Names are display strings. Never infer identity from translated names. Collection IDs within an index, product IDs within a collection, variant IDs within a family and surface IDs within a product MUST each be unique. Parameter and state IDs share one namespace per product.

## 2. Resolution

```text
git+https://github.com/OWNER/REPO/PATH@REF[#COLLECTION]
```

PATH ends with .json or .toml. REF is a tag name or full lowercase 40-digit Git commit. A tag may contain slashes. No userinfo, query string or branch selection. The optional fragment selects one collection ID. The reader resolves the tag once, peels an annotated tag and verifies the commit. It reads regular files from that commit only. Resolve references relative to the referring document, normalize dot segments and reject paths escaping the repository. Git readers MUST reject absolute and external asset paths, submodules, symlinks and executable content as code. Do not run a checkout. Use least-privilege repository read access.

For standalone HTTPS sources, resolve relative paths against the final URL after redirects. Public assets may use absolute HTTPS URLs. Use checksums for mutable locations. Implementations should limit downloads and reject private network targets.

## 3. Documents

A catalog contains version, type = catalog, id, name and collections. Each entry has id and path. A child MUST be a collection with that ID. Nested indexes are invalid. A collection can be imported directly. It contains version, type = collection, id, name, optional marketplace and items. A successful import preserves each named collection. A host may also create an aggregate group and permit membership in local groups. Reject duplicate or malformed entries before publishing changes.

An item requires id, name, brand, category, dimensions and model. Optional metadata includes manufacturer, marketplace, sku, storeUrl, description and space-separated tags. Keep SKUs as strings, including any leading zeros. Marketplace identifies the seller or platform. Brand identifies the displayed label. Manufacturer identifies the producer when known. Store URLs are informational HTTPS links. Never download store pages as models. The item marketplace overrides the collection default.

Kind defaults to furniture. Other values are light, vehicle, charger and marker. Consumers may render a static GLB fallback when specialized features are unavailable. A marker using a custom icon can carry its own flat GLB. Built-in procedural items can be exchanged as baked static meshes. Room geometry, doors and window controllers are host concerns.

## 4. Assets and coordinates

Use a static, self-contained GLB 2.0 with a default scene, triangle geometry and embedded buffers and images. Avoid skinning, animations, external URIs and runtime extensions. Export +Y up, local +Z front, X across. The pivot is bottom center. Consumers normalize the default scene bounds before applying dimensions. Width, depth and height are metres on X, Z and Y respectively, each 0.01–20. Positive yaw uses right-handed degrees about +Y.

Each resource declares exactly one of contentUrl or base64. Use standard padded Base64 without line breaks, or a data URL in contentUrl. sha256 is optional lowercase hex over decoded bytes and MUST match when present. Texture resources are PNG images. Textures map local names to resources. Use UV0 and sRGB for color maps. Thumbnail generation is host-side. Mesh and material clones MUST isolate instance changes.

## 5. Variants and identity

If variants is absent, enumerate one product with no variant ID. Otherwise enumerate exactly the listed variants. Each supplies id and name. A variant may replace sku, storeUrl, model, dimensions or placement wholesale and supply values keyed by parameter ID. Merge by copying the family, applying the overrides and replacing the indicated parameter defaults. No recursive merge. Validate all overrides. A variant must not override states. Display both family and variant names.

Logical identity is repository, collection ID, family ID and optional variant ID. Include commit and collection path for a reproducible revision. Hosts may map this tuple to an opaque local ID. Preserve source metadata. Different revisions can coexist. An identical reimport should reuse the same definition.

## 6. Parameters and states

Both arrays contain id, label, type, default and property. Optional fields are unit, choices, min, max and target. The default MUST have the declared type. Number bounds are inclusive. Choice and texture values must occur in a nonempty list of unique choices. Every texture choice must name a texture resource. Colors are sRGB #RRGGBB. Booleans are native booleans. Strings are plain data. Prefer plain labels and bounded fields.

| Property | Type | Effect |
| --- | --- | --- |
| color | color | Set base color for the named material. Vertex colors and textures multiply it |
| map | texture | Assign a referenced color map to the named material |
| reverse | boolean | Rotate the normalized product 180 degrees around Y inside its placement. Useful for pillow orientation |
| visible | boolean | Toggle a named node and its subtree |
| power | boolean | Toggle emission on a named material. A lighting host can also supply a local light |
| data | any declared type | Store a value for display or integration without a required visual effect |

Use exact, stable material or node names for targeted properties. Avoid assigning the same property twice on one target. Keep reverse for symmetric footprints. Parameters are durable instance choices. States are runtime readings or simulation overrides. Resolve from live state, then saved fallback, then resolved default. Never write live sensor values into the library. Units are display metadata. Width, depth and height are universal editable instance parameters represented by size. Place entity bindings in the host scene.

## 7. Support and attachment

Placement.on is a placement preference from auto, floor, surface, wall or ceiling. offset is optional elevation above the floor in metres. A floor-based editor may expose manual elevation for wall and ceiling preferences. Surface providers declare placement.surfaces. The receiving preference and provided surfaces are independent.

For each rectangle, x and z are center offsets as fractions of width and depth from the product center. Width and depth are fractions of their respective dimensions. The rectangle must fit inside the footprint. y is a fraction of product height from the base. Clearance is optional free height in metres at default size, scaled by the provider's Y scale. Rotate and scale the footprint into provider-local coordinates. Test the footprint and available headroom. Offer valid tiers by height. A consumer may refine these checks using the actual mesh or infer surfaces where none are declared.

Scene entries use independent instance IDs and absolute coordinates. support_id references a supporting instance, never the product. Reject missing parents and cycles. On a parent transform, recover each child's old local center and relative yaw, apply the new parent transform and retain child dimensions. Removing support clears the link while preserving the current world pose. [Example scene fragment](examples/instance.json).

## 8. Host limits and evolution

The Houseplan importer supports 50 collection references, 50 families per collection and 100 resolved products per import. It limits documents to 32 MiB each, GLBs to 24 MiB, PNGs to 4 MiB and 4096 pixels per side, and combined input to 96 MiB. Use short ASCII resource paths. It supports one annotated tag layer. Unavailable features must retain a useful static representation. Security limits take precedence over preview fidelity.

Version 1 flat feeds remain a separate editor input. Convert by adding document type and ID, using metres, converting each model to a resource and removing the old units key. Breaking structural changes require a new wire version. Release tags version catalog content independently.
