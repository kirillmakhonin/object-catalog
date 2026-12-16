import * as T from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { ensure } from './source.js'

const stage = document.querySelector('#stage')
const vec = (...v) => new T.Vector3(...v)
function scene() {
  const s = new T.Scene(),
    main = new T.DirectionalLight(0xfff3dc, 2.1),
    rim = new T.DirectionalLight(0xf8fcff, 1.35)
  main.position.set(-3, 6, 5)
  rim.position.set(3, 4, -5)
  s.add(main, rim, new T.HemisphereLight(0xffffff, 0xb2b6b1, 1.65))
  return s
}
const s = scene(),
  small = scene()
const renderer = new T.WebGLRenderer({ alpha: true, antialias: true }),
  thumb = new T.WebGLRenderer({ alpha: true, antialias: true })
renderer.setPixelRatio(Math.min(2, devicePixelRatio))
stage.append(renderer.domElement)
thumb.setSize(180, 156)
const cam = new T.OrthographicCamera(-1, 1, 1, -1, 0.001, 200),
  mini = cam.clone(),
  controls = new OrbitControls(cam, renderer.domElement)
controls.enablePan = false
controls.minZoom = 0.25
controls.maxZoom = 10
const draw = () => renderer.render(s, cam)
controls.addEventListener('change', draw)
const pivot = new T.Group()
s.add(pivot)
const shadowCanvas = document.createElement('canvas')
shadowCanvas.width = shadowCanvas.height = 128
const ctx = shadowCanvas.getContext('2d'),
  grad = ctx.createRadialGradient(64, 64, 1, 64, 64, 64)
grad.addColorStop(0, '#0c372b48')
grad.addColorStop(1, '#0c372b00')
ctx.fillStyle = grad
ctx.fillRect(0, 0, 128, 128)
const shadow = new T.Mesh(
  new T.PlaneGeometry(1, 1),
  new T.MeshBasicMaterial({ map: new T.CanvasTexture(shadowCanvas), transparent: true, depthWrite: false }),
)
shadow.rotation.x = -Math.PI / 2
s.add(shadow)
let active,
  view = 'orbit'
function resize() {
  const w = stage.clientWidth,
    h = stage.clientHeight
  if (!w || !h) return
  renderer.setSize(w, h, false)
  if (!active) return
  const { width, depth, height } = active.size
  const aspect = w / h
  const radius = Math.hypot(width, depth, height) * 0.6
  cam.right = radius * Math.max(aspect, 1)
  cam.left = -cam.right
  cam.top = radius * Math.max(1 / aspect, 1)
  cam.bottom = -cam.top
  cam.updateProjectionMatrix()
  draw()
}
new ResizeObserver(resize).observe(stage)
function fit(mode) {
  view = mode
  cam.position
    .copy(mode === 'front' ? vec(0, 0, 1) : mode === 'top' ? vec(0, 1, 0.0001) : vec(4, 3, 8))
    .normalize()
    .multiplyScalar(55)
  cam.zoom = 1
  controls.update()
  for (const b of document.querySelectorAll('[data-view]'))
    b.setAttribute('aria-pressed', String(mode === b.dataset.view))
  resize()
}
for (const b of document.querySelectorAll('[data-view]')) b.onclick = () => fit(b.dataset.view)
document.querySelector('#fit').onclick = () => fit(view)
controls.addEventListener('start', () => {
  if (view !== 'orbit') {
    view = 'orbit'
    for (const b of document.querySelectorAll('[data-view]'))
      b.setAttribute('aria-pressed', String(b.dataset.view === view))
  }
})
const manager = new T.LoadingManager()
manager.setURLModifier((url) => {
  ensure(url.startsWith('blob:'), 'External model resource blocked')
  return url
})
const loader = new GLTFLoader(manager)
async function model(a) {
  const raw = await a.read(a.model)
  const header = new DataView(raw)
  ensure(
    header.getUint32(0, true) === 0x46546c67 &&
      header.getUint32(4, true) === 2 &&
      header.getUint32(8, true) === raw.byteLength,
    'Expected GLB 2.0',
  )
  const doc = JSON.parse(
    new TextDecoder().decode(new Uint8Array(raw, 20, header.getUint32(12, true))),
    (k, v) => {
      ensure(!['uri', '__proto__', 'constructor', 'prototype'].includes(k), 'Use self-contained GLBs')
      return v
    },
  )
  ensure(
    !doc.animations?.length &&
      !doc.skins?.length &&
      doc.accessors.reduce((n, t) => n + t.count, 0) <= 12000000,
    'Expected a static mesh within the viewer limit',
  )
  const object = (await loader.parseAsync(raw, '')).scene
  const box = new T.Box3().setFromObject(object, true),
    span = box.getSize(vec())
  ensure(span.x > 0 && span.y > 0 && span.z > 0, 'Empty model')
  object.position.sub(box.getCenter(vec()))
  const unit = new T.Group()
  unit.add(object)
  unit.scale.set(1 / span.x, 1 / span.y, 1 / span.z)
  return unit
}
function load(a) {
  return (a.loaded ??= model(a))
}
function texture(a, name) {
  a.maps ??= new Map()
  if (!a.maps.has(name))
    a.maps.set(
      name,
      (async () => {
        const raw = await a.read(a.textures[name], 4 * 1024 * 1024)
        const data = new DataView(raw)
        ensure(
          data.getUint32(0) === 0x89504e47 && data.getUint32(16) <= 4096 && data.getUint32(20) <= 4096,
          'Invalid PNG',
        )
        const image = await createImageBitmap(new Blob([raw], { type: 'image/png' }))
        const map = new T.Texture(image)
        map.flipY = false
        map.colorSpace = T.SRGBColorSpace
        map.needsUpdate = true
        return map
      })(),
    )
  return a.maps.get(name)
}
async function style(a, unit) {
  for (const f of [...(a.parameters || []), ...(a.states || [])]) {
    const v = a.values[f.id]
    if (f.property === 'visible') {
      const node = unit.getObjectByName(f.target)
      if (node) node.visible = v
    }
    const map = f.property === 'map' ? await texture(a, v) : null
    if (v !== a.values[f.id]) continue
    unit.traverse((o) => {
      if (!o.isMesh) return
      for (const m of [o.material].flat()) {
        if (m.name !== f.target) continue
        if (f.property === 'color') m.color.set(v)
        if (f.property === 'map' && m.map !== map) {
          m.map = map
          m.needsUpdate = true
        }
        if (f.property === 'power' && m.emissive) m.emissive.set(v ? '#ffc570' : '#000000')
      }
    })
  }
}
function size(group, a) {
  const { width, depth, height } = a.size
  group.scale.set(width, height, depth)
  const reverse = [...(a.parameters || []), ...(a.states || [])].some(
    (f) => f.property === 'reverse' && a.values[f.id],
  )
  group.rotation.y = (a.angle * Math.PI) / 180 + (reverse ? Math.PI : 0)
}
export async function update(a) {
  if (active !== a || !pivot.children.length) return
  size(pivot, a)
  shadow.scale.set(a.size.width * 1.8, a.size.depth * 1.8, 1)
  shadow.position.y = -a.size.height / 2 - 0.001
  shadow.rotation.z = pivot.rotation.y
  await style(a, pivot.children[0])
  resize()
}
export async function display(a) {
  active = a
  pivot.clear()
  shadow.visible = false
  draw()
  if (!a) return
  const unit = await load(a)
  if (active !== a) return
  pivot.add(unit)
  shadow.visible = true
  await update(a)
  if (active === a) fit('orbit')
}
export async function thumbnail(a) {
  const unit = await load(a)
  await style(a, unit)
  const group = new T.Group()
  group.add(unit.clone())
  size(group, a)
  small.add(group)
  const r = Math.hypot(...Object.values(a.size)) * 0.51
  mini.position.set(24, 18, 46)
  mini.lookAt(0, 0, 0)
  Object.assign(mini, { top: r, bottom: -r, left: (-r * 180) / 156, right: (r * 180) / 156 })
  mini.updateProjectionMatrix()
  thumb.render(small, mini)
  small.remove(group)
  return thumb.domElement.toDataURL()
}
export function dispose(a) {
  a.loaded
    ?.then((o) =>
      o.traverse((m) => {
        m.geometry?.dispose()
        if (m.material)
          for (const mat of [m.material].flat()) {
            for (const t of Object.values(mat)) if (t?.isTexture) t.dispose()
            mat.dispose()
          }
      }),
    )
    .catch(() => {})
  a.maps?.forEach((t) =>
    t
      .then((m) => {
        m.image.close()
        m.dispose()
      })
      .catch(() => {}),
  )
}
