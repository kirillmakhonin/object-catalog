import { parse } from 'smol-toml'
const MB = 1024 ** 2
export function ensure(test, message) {
  if (!test) throw Error(message)
}
function secure(url) {
  ensure(
    !url.username && !url.password && (url.protocol === 'https:' || url.origin === location.origin),
    'Enter a public HTTPS catalog URL.',
  )
  return url
}
async function download(url, limit) {
  const res = await fetch(secure(new URL(url)), {
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    signal: AbortSignal.timeout(30000),
  })
  ensure(res.ok, 'HTTP ' + res.status + ' loading ' + new URL(url).pathname)
  const reader = res.body.getReader(),
    parts = []
  let n = 0
  for (;;) {
    const { value, done } = await reader.read()
    if (done) break
    n += value.length
    if (n > limit) {
      await reader.cancel()
      throw Error('File exceeds viewer size limit')
    }
    parts.push(value)
  }
  return { data: await new Blob(parts).arrayBuffer(), href: res.url }
}
async function gitURL(url) {
  const match = url.match(/^git\+https:\/\/github\.com\/([\w.-]+\/[\w.-]+)\/([\w./-]+)@([\w./-]+)$/)
  ensure(
    match && !match.slice(1).some((m) => m.split('/').some((k) => !k || k === '.' || k === '..')),
    'Use git+https://github.com/owner/repo/catalog.json@tag',
  )
  const [, repo, path, ref] = match
  let sha = ref
  if (!/^[0-9a-f]{40}$/.test(ref)) {
    const api = async (path) => {
      const { data } = await download('https://api.github.com/repos/' + repo + '/git/' + path, MB)
      return JSON.parse(new TextDecoder().decode(data))
    }
    let obj = (await api('ref/tags/' + ref)).object
    if (obj.type === 'tag') obj = (await api('tags/' + obj.sha)).object
    ensure(obj.type === 'commit', 'Tag must point to a commit')
    sha = obj.sha
  }
  return 'https://raw.githubusercontent.com/' + repo + '/' + sha + '/' + path
}
export async function catalog(source, files) {
  let [address, selector] = source
    .trim()
    .replace(/^git https:/, 'git+https:')
    .split('#')
  const git = address.startsWith('git+')
  if (git) address = await gitURL(address)
  const root = files ? new URL('https://local.invalid/' + address) : secure(new URL(address, location.href))
  if (root.hostname === 'github.com')
    address = root.href.replace(
      /^https:\/\/github.com\/([^/]+\/[^/]+)\/blob\//,
      'https://raw.githubusercontent.com/$1/',
    )
  else address = root.href
  let remaining = 160 * MB
  const cache = new Map()
  async function read(ref, base, limit) {
    const u = new URL(ref, base)
    if (git)
      ensure(
        u.href.startsWith(address.split('/').slice(0, 6).join('/') + '/'),
        'Reference outside pinned revision',
      )
    if (!cache.has(u.href))
      cache.set(
        u.href,
        (async () => {
          let result
          if (files) {
            const path = decodeURIComponent(u.pathname.slice(1)),
              file = files.get(path)
            ensure(
              u.origin === root.origin && file && file.size <= limit,
              'Missing or oversized local file ' + path,
            )
            result = { data: await file.arrayBuffer(), href: u.href }
          } else result = await download(u.href, limit)
          remaining -= result.data.byteLength
          ensure(remaining >= 0, 'Catalog exceeds viewer size limit')
          return result
        })(),
      )
    const result = await cache.get(u.href)
    ensure(result.data.byteLength <= limit, 'File too large')
    return result
  }
  async function doc(ref, base) {
    const { data, href } = await read(ref, base, 32 * MB)
    const text = new TextDecoder().decode(data).trim()
    const d = text.startsWith('{') ? JSON.parse(text) : parse(text)
    ensure([1, 2].includes(d.version), 'Expected a version 1 or 2 catalog')
    return { d, href }
  }
  async function resource(spec, base, limit = 24 * MB) {
    const ref = spec.contentUrl || ''
    let bytes
    if (spec.base64 || ref.startsWith('data:')) {
      const encoded = spec.base64 || ref.split(',')[1]
      ensure(encoded.length <= limit * 1.34, 'Inline file too large')
      bytes = Uint8Array.from(atob(encoded), (c) => c.charCodeAt(0)).buffer
    } else bytes = (await read(ref, base, limit)).data
    if (spec.sha256) {
      const hash = await crypto.subtle.digest('SHA-256', bytes)
      ensure(
        Array.from(new Uint8Array(hash), (n) => n.toString(16).padStart(2, '0')).join('') === spec.sha256,
        'Checksum mismatch',
      )
    }
    return bytes
  }
  const { d, href } = await doc(address, address)
  const bundle = {
    source,
    local: !!files,
    name: d.name || d.id || 'Catalog',
    items: [],
    urls: [],
    active: true,
    href,
  }
  const refs = d.type === 'catalog' ? d.collections.filter((r) => !selector || r.id === selector) : [null]
  ensure(refs.length > 0 && refs.length <= 50, 'Select a valid collection')
  for (const r of refs) {
    const { d: group, href: base } = r ? await doc(r.path, href) : { d, href }
    ensure(
      (!r || r.id === group.id) && (!selector || selector === group.id) && Array.isArray(group.items),
      'Invalid collection',
    )
    for (const family of group.items) {
      const variants = []
      for (const variant of family.variants || [null]) {
        const a = {
          ...family,
          ...variant,
          values: { ...variant?.values },
          collection: group.name || group.id || bundle.name,
          bundle,
          marketplace: family.marketplace || group.marketplace,
          variants,
          variant: variant?.name,
          family: family.name,
          name: variant ? family.name + ' · ' + variant.name : family.name,
          read: (spec, limit) => resource(spec, base, limit),
        }
        a.key = [group.id || 'items', family.id, variant?.id].filter(Boolean).join('/')
        const k = group.version === 1 ? { cm: 0.01, in: 0.0254, mm: 0.001, m: 1 }[group.units || 'm'] : 1
        a.size = Object.fromEntries(['width', 'depth', 'height'].map((x) => [x, a.dimensions[x] * k]))
        ensure(
          Object.values(a.size).every((v) => v >= 0.01 && v <= 20) && a.model && a.name,
          'Invalid dimensions or model',
        )
        a.defaults = {
          ...Object.fromEntries([...(a.parameters || []), ...(a.states || [])].map((f) => [f.id, f.default])),
          ...a.values,
        }
        a.values = { ...a.defaults }
        a.original = { ...a.size }
        a.angle = 0
        variants.push(a)
        bundle.items.push(a)
        ensure(bundle.items.length <= 100, 'Too many products')
      }
    }
  }
  ensure(bundle.items.length, 'No products found')
  return bundle
}
