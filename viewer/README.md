# Browser viewer

[Open the viewer](https://kirillmakhonin.github.io/object-catalog/). The starter catalog ships with the site. No account is required. The viewer reads public sources directly in the browser. For local files use **Open folder** with the checkout root. Folder contents stay on your machine.

Enter a public HTTPS URL or a pinned GitHub reference and press **Add catalog**. Each addition joins the current library. Choose one catalog to filter or remove it. Search across names, IDs, brands, manufacturers, SKUs and tags. Use Filters for category, marketplace and brand. Choose a thumbnail or switch model in the inspector. Edits are kept independently for each model while the page is open. Reset restores the selected model.

**Copy link** includes the public source addresses, selected model and its current size, rotation, parameters and states. The settings are in the URL fragment. Anyone with that link can read them. Avoid credentials, sensitive values and signed private URLs. The link button is disabled when a local folder is loaded. Changes never write to GitHub or a connected device.

## URL examples

- [Single JSON collection](https://kirillmakhonin.github.io/object-catalog/?catalog=basic/collections/home.json)
- [TOML with an inline model](https://kirillmakhonin.github.io/object-catalog/?catalog=basic/examples/book.toml)
- [Two catalogs together](https://kirillmakhonin.github.io/object-catalog/?catalog=basic/collections/garage.json&catalog=basic/examples/book.toml)
- [A Git tag with a collection selector](https://kirillmakhonin.github.io/object-catalog/?catalog=git%2Bhttps%3A%2F%2Fgithub.com%2Fkirillmakhonin%2Fobject-catalog%2Fcatalog.json%40v0.1.0%23garage)

Use repeated `catalog` parameters, up to ten sources at startup. `url` is an accepted alias. Encode the complete source as a query value including any +, # or &. The optional item is a zero-based catalog index, a colon, then the collection ID, family ID and optional variant ID separated by slashes.

```js
const viewer = new URL('https://kirillmakhonin.github.io/object-catalog/')
viewer.searchParams.append('catalog', 'git+https://github.com/kirillmakhonin/object-catalog/catalog.json@v0.1.0')
viewer.searchParams.set('item', '0:garage/q5/sportback')
console.log(viewer.href)
```

External hosts must allow CORS for the catalog, referenced collections, GLBs and textures. Use self-contained static GLBs and PNG textures. GitHub's unauthenticated API limits apply to tag resolution. Full commit hashes bypass tag lookup. Local folders require relative resources. The viewer shows placement preferences and shelf levels. Use the house editor for scene placement, simulation and live device links.

## Development

Run `npm ci && npm run build` at repository root. Preview with `python3 -m http.server 8079 --bind 127.0.0.1 --directory docs`. GitHub Pages serves main's docs directory. Rebuild and commit docs with source changes. The build stages the starter files reachable from catalog.json and embeds the JavaScript dependencies. Keep private catalogs outside this public checkout.
