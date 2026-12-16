import { catalog } from './source.js'
import { display, update, thumbnail, dispose } from './render.js'
const $ = (id) => document.getElementById(id)
const node = (tag, text) => {
  const e = document.createElement(tag)
  if (text != null) e.textContent = text
  return e
}
const starter = 'basic/catalog.json',
  bundles = [],
  facets = ['brand', 'category', 'marketplace']
let active = null,
  serial = 0
const clean = (s) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
function notify(msg = '') {
  $('notice').hidden = !msg
  $('notice').textContent = msg
}
const all = () => bundles.flatMap((b) => b.items)
function options(select, title, choices) {
  const previous = select.value
  select.replaceChildren(new Option(title, ''))
  for (const [key, label] of choices) select.add(new Option(label, key))
  if (choices.some(([v]) => v === previous)) select.value = previous
}
function field(parent, label, input, action) {
  const line = node('label', label)
  line.append(input)
  parent.append(line)
  input.oninput = () => {
    if (!input.validity.valid) return
    action(
      input.type === 'checkbox' ? input.checked : input.type === 'number' ? input.valueAsNumber : input.value,
    )
    update(active).catch((e) => notify(e.message))
  }
}
function input(type, value) {
  const el = node('input')
  el.type = type
  if (type === 'checkbox') el.checked = value
  else el.value = value
  return el
}
function panel(label) {
  const box = node('div')
  box.append(node('h3', label))
  $('controls').append(box)
  return box
}
function info(a) {
  for (const id of ['meta', 'controls', 'variants', 'name', 'maker', 'desc']) $(id).replaceChildren()
  $('store').hidden = true
  $('reset').disabled = !a
  if (!a) return
  $('name').textContent = a.family
  $('maker').textContent = a.brand
  $('desc').textContent = a.description || ''
  if (a.variants.length > 1) {
    const select = node('select')
    select.setAttribute('aria-label', 'Model variant')
    a.variants.forEach((v, i) => select.add(new Option(v.variant, i, false, v === a)))
    select.onchange = () => selectItem(a.variants[select.selectedIndex])
    $('variants').append(node('b', 'Model'), select)
  }
  for (const group of ['parameters', 'states']) {
    if (!a[group]?.length) continue
    const block = panel(group === 'states' ? 'States' : 'Parameters')
    for (const f of a[group]) {
      const v = a.values[f.id]
      let control
      if (f.choices) {
        control = node('select')
        for (const option of f.choices) control.add(new Option(option, option, false, option === v))
      } else {
        control = input({ boolean: 'checkbox', number: 'number', color: 'color' }[f.type] || 'text', v)
        if (f.min != null) control.min = f.min
        if (f.max != null) control.max = f.max
        control.step = 'any'
      }
      control.name = f.id
      field(block, f.label + (f.unit ? ' (' + f.unit + ')' : ''), control, (v) => (a.values[f.id] = v))
    }
  }
  const dims = panel('Dimensions')
  for (const k of ['width', 'depth', 'height']) {
    const n = input('number', +(a.size[k] * 100).toFixed(5))
    n.min = 1
    n.max = 2000
    n.step = 'any'
    n.required = true
    field(dims, k[0].toUpperCase() + k.slice(1) + ' (cm)', n, (v) => {
      a.size[k] = v / 100
      heights(a)
    })
  }
  const angle = input('number', a.angle)
  angle.step = 'any'
  angle.required = true
  field(dims, 'Rotation (°)', angle, (v) => (a.angle = v))
  for (const [title, value] of [
    ['Catalog', a.bundle.name],
    ['Collection', a.collection],
    ['Category', a.category],
    ['Manufacturer', a.manufacturer],
    ['Marketplace', a.marketplace],
    ['SKU', a.sku],
    ['Placement', a.placement?.on],
    ['ID', a.key],
  ]) {
    if (value) $('meta').append(node('dt', title), node('dd', value))
  }
  if (a.placement?.surfaces?.length) {
    const h = node('dd')
    h.id = 'heights'
    $('meta').append(node('dt', 'Surfaces'), h)
    heights(a)
  }
  if (/^https:\/\//.test(a.storeUrl)) {
    $('store').href = a.storeUrl
    $('store').hidden = false
  }
}
function heights(a) {
  if ($('heights'))
    $('heights').textContent = a.placement.surfaces
      .map((s) => +(s.y * a.size.height * 100).toFixed(2) + ' cm')
      .join(', ')
}
// Only share settings when explicitly requested. Never include local file contents.
function snapshot(a) {
  const params = {}
  for (const [id, value] of Object.entries(a.values)) if (value !== a.defaults[id]) params[id] = value
  return { params, size: a.size, angle: a.angle }
}
function restore(a, text) {
  const { params, size, angle } = JSON.parse(text)
  for (const k of Object.keys(a.size))
    if (Number.isFinite(size?.[k]) && size[k] >= 0.01 && size[k] <= 20) a.size[k] = size[k]
  if (Number.isFinite(angle)) a.angle = angle
  for (const f of [...(a.parameters || []), ...(a.states || [])]) {
    const v = params?.[f.id]
    if (typeof v !== typeof f.default || (f.choices && !f.choices.includes(v))) continue
    if (f.type === 'number' && (!Number.isFinite(v) || v < f.min || v > f.max)) continue
    if (f.type === 'color' && !/^#[0-9a-f]{6}$/i.test(v)) continue
    if (typeof v === 'string' && v.length > 500) continue
    a.values[f.id] = v
  }
}
function link() {
  const u = new URL(location.href)
  u.hash = ''
  u.search = ''
  for (const b of bundles) if (!b.local) u.searchParams.append('catalog', b.source)
  if (active && !active.bundle.local)
    u.searchParams.set('item', bundles.filter((b) => !b.local).indexOf(active.bundle) + ':' + active.key)
  history.replaceState(null, '', u)
  $('copy').disabled = !bundles.length || bundles.some((b) => b.local)
}
async function selectItem(a) {
  active = a
  info(a)
  for (const b of $('list').children) b.classList.toggle('selected', b.item === a)
  $('source').textContent = a?.bundle.source || ''
  $('loading').textContent = a
    ? 'Loading model…'
    : bundles.length
      ? 'No matches. Adjust the search or filters.'
      : 'Add a catalog URL or open a folder.'
  link()
  try {
    await display(a)
    if (active === a && a) $('loading').textContent = ''
  } catch (e) {
    if (active === a) $('loading').textContent = 'Model unavailable. ' + e.message
  }
}
let queue = Promise.resolve()
const observer = new IntersectionObserver((entries) => {
  for (const { target, isIntersecting } of entries)
    if (isIntersecting) {
      observer.unobserve(target)
      queue = queue
        .then(async () => {
          if (!target.isConnected) return
          const a = target.parentNode.item
          target.src = a.icon ??= await thumbnail(a)
        })
        .catch(() => {
          target.alt = 'No image'
        })
    }
})
function render(preferred) {
  observer.disconnect()
  const words = clean($('search').value).trim().split(/\s+/)
  const items = all().filter(
    (a) =>
      (!$('catalog').value || a.bundle.id === $('catalog').value) &&
      (!$('collection').value || $('collection').value === a.collection) &&
      facets.every((k) => !$(k).value || $(k).value === a[k]) &&
      words.every((w) =>
        clean(
          [
            a.name,
            a.key,
            a.brand,
            a.tags,
            a.sku,
            a.category,
            a.marketplace,
            a.manufacturer,
            a.collection,
          ].join(' '),
        ).includes(w),
      ),
  )
  $('count').textContent = items.length + (items.length === 1 ? ' model' : ' models')
  $('list').replaceChildren()
  for (const a of items) {
    const b = node('button'),
      img = node('img'),
      title = node('span', a.name)
    b.item = a
    img.alt = ''
    title.append(node('small', a.brand || a.category))
    b.append(img, title)
    b.onclick = () => selectItem(a)
    $('list').append(b)
    observer.observe(img)
  }
  const next = [preferred, active].find((a) => items.includes(a)) || items[0]
  selectItem(next)
}
function refresh(preferred) {
  options(
    $('catalog'),
    'All catalogs (' + bundles.length + ')',
    bundles.map((b) => [b.id, b.name + ' · ' + b.id]),
  )
  for (const k of ['collection', ...facets]) {
    const names = [
      ...new Set(
        all()
          .map((a) => a[k])
          .filter(Boolean),
      ),
    ].sort()
    options(
      $(k),
      k === 'category' ? 'All categories' : 'All ' + k + 's',
      names.map((n) => [n, n]),
    )
  }
  $('remove').disabled = !$('catalog').value
  render(preferred)
}
for (const k of facets) {
  const select = node('select')
  select.id = k
  select.setAttribute('aria-label', k)
  $('filters').append(select)
}
for (const k of ['search', 'collection', ...facets]) $(k).oninput = () => render()
$('catalog').onchange = () => {
  clear()
  refresh()
}
function clear() {
  for (const k of ['search', 'collection', ...facets]) $(k).value = ''
}
$('remove').onclick = () => {
  const i = bundles.findIndex((b) => b.id === $('catalog').value)
  if (i < 0) return
  const [bundle] = bundles.splice(i, 1)
  bundle.items.forEach(dispose)
  clear()
  refresh()
}
$('reset').onclick = () => {
  active.size = { ...active.original }
  active.angle = 0
  active.values = { ...active.defaults }
  selectItem(active)
}
$('copy').onclick = async () => {
  try {
    const u = new URL(location.href)
    if (active) u.hash = 'settings=' + encodeURIComponent(JSON.stringify(snapshot(active)))
    await navigator.clipboard.writeText(u.href)
    $('copy').textContent = 'Copied'
    setTimeout(() => ($('copy').textContent = 'Copy link'), 1800)
  } catch {
    notify('Copy the URL from your address bar.')
  }
}
async function add(source, files) {
  if (!files) {
    const duplicate = bundles.find((b) => !b.local && b.source === source)
    if (duplicate) return duplicate
  }
  const b = await catalog(source, files)
  b.id = String(++serial)
  bundles.push(b)
  return b
}
async function open(source, files) {
  notify('Reading catalog…')
  try {
    const b = await add(source, files)
    clear()
    $('catalog').value = ''
    refresh(b.items[0])
    $('url').value = ''
    notify()
  } catch (e) {
    notify(e.message + '. Use a public URL with CORS enabled or open a local folder.')
  }
}
$('open').onsubmit = (e) => {
  e.preventDefault()
  open($('url').value.trim())
}
$('demo').onclick = () => open(starter)
$('local').onclick = () => $('files').click()
$('files').onchange = () => {
  const files = new Map(
    [...$('files').files].map((f) => [f.webkitRelativePath.split('/').slice(1).join('/'), f]),
  )
  const path =
    ['catalog.json', 'catalog.toml'].find((n) => files.has(n)) ||
    [...files.keys()].find((n) => /^[^/]+\.(toml|json)$/.test(n))
  if (path) open(path, files)
  else notify('Select a folder containing catalog.json or catalog.toml.')
  $('files').value = ''
}
const query = new URLSearchParams(location.search)
const sources = [...query.getAll('catalog'), ...query.getAll('url')]
const errors = []
$('loading').textContent = 'Reading library…'
for (const source of (sources.length ? sources : [starter]).slice(0, 10)) {
  try {
    await add(source)
  } catch (e) {
    errors.push(e.message)
  }
}
const initial = all().find((a) => bundles.indexOf(a.bundle) + ':' + a.key === query.get('item'))
if (initial && location.hash.startsWith('#settings=')) {
  try {
    restore(initial, decodeURIComponent(location.hash.slice(10)))
  } catch {
    errors.push('Invalid preview settings')
  }
}
refresh(initial)
if (errors.length) notify(errors.join(' · ') + '. Check the URL and CORS permissions or open a folder.')
