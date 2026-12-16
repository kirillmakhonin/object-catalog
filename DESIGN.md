# Design rationale

## What belongs together

A room editor needs a fast path from a small thumbnail to a placed object. Familiar build-and-buy interactions inform this design. A browser shows categories and collections, groups related shapes, offers finish swatches, previews options, and tests a footprint against available support heights. The data is independent of any game's file formats or assets.

| Question | Owner | Example |
| --- | --- | --- |
| Which library version? | Repository and resolved commit | A private Git tag pinned on import |
| Where can I browse? | Index and collection | Home essentials, Garage |
| Which product? | Family | Audi Q5 |
| Which construction or SKU? | Variant | SUV or Sportback, each with its own mesh |
| How should this copy look? | Instance parameters | Fabric, pillow orientation, paint tint |
| What is happening now? | Instance state, optionally live | Power, fuel percentage |
| Where can it go? | Placement rules | A bookcase provides four shelf regions |
| Where is it now? | Scene | World pose, size, support ID, entity bindings |

## Tradeoffs

A named family with optional variants avoids duplicating store metadata for every model. Static variants may override the mesh and dimensions. Recoloring an upholstered chair uses a material parameter. A wider frame sold under another SKU deserves a variant. Arbitrary user resizing stays on the placement.

State and parameter descriptors share a small type system. A state can change while the design stays untouched. A Home Assistant driver can supply live power and brightness. The private entity ID, access token and actual room location belong in the consuming application. Imported data never executes callbacks.

An explicit surface is a named, normalized horizontal rectangle. A geometry-aware host can intersect it with actual flat geometry. Geometry probing also supports legacy assets without rectangles and circular tables. A simpler configurator can display a shelf selector from the rectangles alone. A scene records absolute poses alongside links so a read-only renderer can display the same scene without a parenting engine.

Small objects can travel in one text file. Large objects use relative paths and checksums. Multiple collections share one asset by pointing to the same blob. The host caches by content hash, records the resolved commit, and can keep a project usable offline. An update gets a separate identity so existing placements remain reproducible.

## Interoperability

Use ordinary strings, finite numbers, booleans, lists and maps. Every language can parse JSON. TOML maps to the same tree. Product metadata borrows vocabulary from [Schema.org Product](https://schema.org/Product). Geometry uses [glTF 2.0](https://registry.khronos.org/glTF/specs/2.0/glTF-2.0.html). The envelope, bindings and Git locator are specific to this project. No JavaScript expressions, engine classes, native serialization or game binaries are required.
