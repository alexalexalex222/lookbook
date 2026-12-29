/* Opens a glTF or GLB file, says what every part of it weighs, folds triangles together, and packs what is left into a smaller GLB. No drawing in here. */
/* ---------- small sums ---------- */
const $ = s => document.querySelector(s), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], times = (a, k) => [a[0] * k, a[1] * k, a[2] * k]
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], long = a => Math.hypot(a[0], a[1], a[2]), unit = a => times(a, 1 / (long(a) || 1))
const STILL = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]
function mul(a, b) { const o = new Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[r + 4] * b[c * 4 + 1] + a[r + 8] * b[c * 4 + 2] + a[r + 12] * b[c * 4 + 3]; return o }
const move = (m, p) => [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]]
function place(t = [0, 0, 0], q = [0, 0, 0, 1], s = [1, 1, 1]) {
  const [x, y, z, w] = q, a = s[0], b = s[1], c = s[2]
  return [(1 - 2 * (y * y + z * z)) * a, 2 * (x * y + z * w) * a, 2 * (x * z - y * w) * a, 0, 2 * (x * y - z * w) * b, (1 - 2 * (x * x + z * z)) * b, 2 * (y * z + x * w) * b, 0, 2 * (x * z + y * w) * c, 2 * (y * z - x * w) * c, (1 - 2 * (x * x + y * y)) * c, 0, ...t, 1]
}
function undo4(m) { // the way back from any matrix
  const o = Array.from(STILL), a = Array.from(m)
  for (let c = 0; c < 4; c++) {
    let p = c; for (let r = c + 1; r < 4; r++) if (Math.abs(a[c * 4 + r]) > Math.abs(a[c * 4 + p])) p = r
    if (Math.abs(a[c * 4 + p]) < 1e-20) return Array.from(STILL)
    for (let k = 0; k < 4; k++) { [a[k * 4 + c], a[k * 4 + p]] = [a[k * 4 + p], a[k * 4 + c]]; [o[k * 4 + c], o[k * 4 + p]] = [o[k * 4 + p], o[k * 4 + c]] }
    const d = 1 / a[c * 4 + c]; for (let k = 0; k < 4; k++) { a[k * 4 + c] *= d; o[k * 4 + c] *= d }
    for (let r = 0; r < 4; r++) if (r !== c) { const f = a[c * 4 + r]; for (let k = 0; k < 4; k++) { a[k * 4 + r] -= f * a[k * 4 + c]; o[k * 4 + r] -= f * o[k * 4 + c] } }
  }
  return o
}
const spin = (axis, a) => [...times(axis, Math.sin(a / 2)), Math.cos(a / 2)]
const turnBy = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]]
function between(a, b, t) { const d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3], s = d < 0 ? -1 : 1, o = a.map((v, i) => mix(v, b[i] * s, t)), l = Math.hypot(...o); return o.map(v => v / l) }

/* ---------- opening a model ---------- */
class Trouble extends Error {}
const KIND = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }, WIDE = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT2: 4, MAT3: 9, MAT4: 16 }
const bytesOf = a => new Uint8Array(a.buffer, a.byteOffset, a.byteLength), words = b => new TextDecoder().decode(b)
const weight = n => n >= 1e7 ? (n / 1e6).toFixed(0) + ' MB' : n >= 999500 ? (n / 1e6).toFixed(n < 1.95e6 ? 2 : 1) + ' MB' : n >= 1000 ? Math.round(n / 1000) + ' KB' : n + ' bytes'

function fromLink(uri) {
  const [, kind, coded, body] = uri.match(/^data:([^;,]*)[^,]*?(;base64)?,([\s\S]*)$/) || []
  if (body == null) return null
  const s = coded ? atob(body) : decodeURIComponent(body), b = new Uint8Array(s.length)
  for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i)
  return { kind, bytes: b }
}
async function openModel(files) {
  const all = [...files], main = all.find(f => /\.(glb|gltf)$/i.test(f.name)) || all[0], raw = new Uint8Array(await main.arrayBuffer()), head = words(raw.subarray(0, 24))
  let json, bin = null, size = main.size
  if (head.startsWith('glTF')) {
    if (raw.length < 20) throw new Trouble('This file stops after a few letters. Export it again.')
    const v = new DataView(raw.buffer), told = v.getUint32(8, true)
    if (v.getUint32(4, true) !== 2) throw new Trouble('This is an old kind of GLB (version 1). Open it in your 3D program and save it again as glTF 2.')
    if (told > raw.length) throw new Trouble(`This file is cut short. It says it is ${weight(told)}, and only ${weight(raw.length)} is here. Copy or download it again.`)
    for (let at = 12; at + 8 <= told;) {
      const n = v.getUint32(at, true), kind = v.getUint32(at + 4, true), part = raw.subarray(at + 8, at + 8 + n)
      if (kind === 0x4E4F534A) json = words(part); else if (kind === 0x004E4942 && !bin) bin = part
      at += 8 + n
    }
  } else if (/^\s*\{/.test(head.replace(/^\uFEFF/, ''))) json = words(raw).replace(/^\uFEFF/, '')
  else throw new Trouble(head.startsWith('PK') ? `“${main.name}” is a zip. Open it first and drop the .glb inside.` : /\.(obj|fbx|stl|blend|usdz?|dae|3ds|step?|skp)$/i.test(main.name) ? `This scale reads .glb and .gltf, not .${main.name.split('.').pop().toLowerCase()}. Most 3D programs can export a .glb.` : `“${main.name}” is not a 3D model this scale can read. It takes .glb and .gltf files.`)
  try { json = JSON.parse(json) } catch { throw new Trouble('The list of parts inside this file is damaged, so nothing can be weighed. Export it again.') }
  if (!json.asset) throw new Trouble('This file is JSON, but not a 3D model.')
  const packed = (json.extensionsRequired || []).find(e => /draco|meshopt/i.test(e))
  if (packed) throw new Trouble(`This model is already squeezed with ${/draco/i.test(packed) ? 'Draco' : 'Meshopt'}, and this page can’t unsqueeze it. Drop the version from before that step.`)
  const beside = uri => { const name = decodeURIComponent(uri).split('/').pop(), f = all.find(f => f.name === name); if (!f) throw new Trouble(`This model keeps some of itself in “${name}”. Choose both files together.`); size += f.size; return f.arrayBuffer().then(b => new Uint8Array(b)) }
  const buffers = [], pictures = []
  for (const b of json.buffers || []) { const got = !b.uri ? bin : fromLink(b.uri)?.bytes || await beside(b.uri); if (!got) throw new Trouble('The shapes are missing from this file. Only the list of parts is here.'); buffers.push(got) }
  for (const p of json.images || []) {
    if (p.bufferView != null) { const v = json.bufferViews[p.bufferView], at = v.byteOffset || 0; pictures.push({ name: p.name, kind: p.mimeType, bytes: buffers[v.buffer].subarray(at, at + v.byteLength) }) }
    else { const got = fromLink(p.uri || ''); pictures.push({ name: p.name, kind: got?.kind || (/png$/i.test(p.uri) ? 'image/png' : 'image/jpeg'), bytes: got?.bytes || await beside(p.uri) }) }
  }
  return gather({ name: main.name, size, json, buffers, pictures })
}

/* one accessor as a tight list of numbers */
function read(doc, i) {
  const a = doc.json.accessors[i], n = WIDE[a.type], T = KIND[a.componentType], out = new T(a.count * n), views = doc.json.bufferViews
  const grab = (view, from, count, wide, K) => {
    const v = views[view], b = doc.buffers[v.buffer], start = (v.byteOffset || 0) + (from || 0), each = wide * K.BYTES_PER_ELEMENT, step = v.byteStride || each, got = new K(count * wide), to = bytesOf(got)
    if (start + step * (count - 1) + each > b.length) throw new Trouble('Part of the shape is missing from this file. It may have been cut short.')
    if (step === each) to.set(b.subarray(start, start + each * count)); else for (let k = 0; k < count; k++) to.set(b.subarray(start + k * step, start + k * step + each), k * each)
    return got
  }
  if (a.bufferView != null) out.set(grab(a.bufferView, a.byteOffset, a.count, n, T))
  if (a.sparse) { const s = a.sparse, at = grab(s.indices.bufferView, s.indices.byteOffset, s.count, 1, KIND[s.indices.componentType]), v = grab(s.values.bufferView, s.values.byteOffset, s.count, n, T); at.forEach((k, m) => out.set(v.subarray(m * n, m * n + n), k * n)) }
  return out
}
function floats(doc, i) {
  if (i == null) return null
  const a = doc.json.accessors[i], v = read(doc, i)
  if (v instanceof Float32Array) return v
  const top = { 5120: 127, 5121: 255, 5122: 32767, 5123: 65535 }[a.componentType]
  return Float32Array.from(v, a.normalized ? x => Math.max(-1, x / top) : x => x)
}

/* every shape that hangs on the model becomes a part you can weigh */
function gather(doc) {
  const { json } = doc, nodes = json.nodes || []
  doc.parts = []; doc.tree = []; doc.rest = nodes.map(n => ({ t: n.translation || [0, 0, 0], q: n.rotation || [0, 0, 0, 1], s: n.scale || [1, 1, 1], m: n.matrix }))
  doc.up = nodes.map(() => -1); nodes.forEach((n, i) => (n.children || []).forEach(c => { doc.up[c] = i }))
  const shared = {}, pass = (i, deep, trail) => {
    if (!nodes[i] || trail.includes(i)) return
    const n = nodes[i], row = { node: i, deep, name: n.name || json.meshes?.[n.mesh]?.name || `Part ${i + 1}`, parts: [] }; doc.tree.push(row)
    if (n.mesh != null) json.meshes[n.mesh].primitives.forEach((prim, k, all) => {
      if (prim.attributes.POSITION == null) return
      const mat = json.materials?.[prim.material], p = { id: doc.parts.length, node: i, mesh: n.mesh, k, prim, name: all.length > 1 ? `${row.name}, ${mat?.name || 'piece ' + (k + 1)}` : row.name, mat: prim.material, skin: n.skin, lifted: false, slim: null }
      doc.parts.push(p); row.parts.push(p); const key = n.mesh + '/' + k; (shared[key] ||= []).push(p); p.twins = shared[key]
    })
    ;(n.children || []).forEach(c => pass(c, deep + 1, [...trail, i]))
  }
  ;(json.scenes?.[json.scene || 0]?.nodes || nodes.map((_, i) => i).filter(i => doc.up[i] < 0)).forEach(i => pass(i, 0, []))
  if (!doc.parts.length) throw new Trouble('This file opened fine, but there is no shape in it to weigh.')
  for (const p of doc.parts) {
    if (p.twins[0] !== p) { p.shape = p.twins[0].shape; p.tris = p.twins[0].tris; continue }
    const a = p.prim.attributes, pos = floats(doc, a.POSITION), count = pos.length / 3, mode = p.prim.mode ?? 4
    let index = p.prim.indices != null ? Uint32Array.from(read(doc, p.prim.indices)) : Uint32Array.from({ length: count }, (_, i) => i)
    if (mode === 5 || mode === 6) { const o = []; for (let i = 2; i < index.length; i++) o.push(...(mode === 6 ? [index[0], index[i - 1], index[i]] : i & 1 ? [index[i - 1], index[i - 2], index[i]] : [index[i - 2], index[i - 1], index[i]])); index = Uint32Array.from(o) }
    if (mode < 4) index = new Uint32Array(0)
    if (index.some(i => i >= count)) throw new Trouble('The shapes in this file point at corners that are not there. Export it again.')
    p.shape = { pos, index, nor: floats(doc, a.NORMAL), uv: floats(doc, a.TEXCOORD_0), tint: floats(doc, a.COLOR_0), tintWide: a.COLOR_0 != null ? WIDE[json.accessors[a.COLOR_0].type] : 0, bones: a.JOINTS_0 != null ? Float32Array.from(read(doc, a.JOINTS_0)) : null, pull: floats(doc, a.WEIGHTS_0) }
    p.shape.nor ||= softNormals(p.shape); p.tris = index.length / 3
  }
  doc.usedBy = doc.pictures.map((_, i) => doc.parts.filter(p => picturesOf(doc, p).includes(i)))
  return doc
}
function eachTexture(o, fn) { for (const k in o) { const v = o[k]; if (v && typeof v === 'object') { if (/texture$/i.test(k) && v.index != null) fn(v); eachTexture(v, fn) } } }
const sourceOf = t => t?.source ?? Object.values(t?.extensions || {}).find(e => e.source != null)?.source
function picturesOf(doc, p) { const got = new Set(); eachTexture(doc.json.materials?.[p.mat] || {}, t => { const s = sourceOf(doc.json.textures?.[t.index]); if (s != null) got.add(s) }); return [...got] }

/* ---------- weighing ---------- */
const accessorSize = a => { const each = WIDE[a.type] * KIND[a.componentType].BYTES_PER_ELEMENT; return a.count * each }
function weigh(doc, p) { // what one part costs: its shape, and its share of any picture
  const list = [...Object.values(p.prim.attributes), ...(p.prim.targets || []).flatMap(t => Object.values(t))].map(i => doc.json.accessors[i]), n = p.slim ? p.slim.from.length : null
  let shape = list.reduce((s, a) => s + (n ? accessorSize({ ...a, count: n }) : accessorSize(a)), 0)
  shape += p.slim ? p.slim.index.length * (n > 65535 ? 4 : 2) : p.prim.indices != null ? accessorSize(doc.json.accessors[p.prim.indices]) : 0
  const same = p.slim ? 1 : p.twins.filter(t => !t.slim && !t.lifted).length || 1
  let art = 0; for (const i of picturesOf(doc, p)) { const users = doc.usedBy[i].filter(u => !u.lifted || u === p).length || 1; art += (doc.pictures[i].small || doc.pictures[i]).bytes.length / users }
  return { shape: shape / same, art, all: shape / same + art }
}

/* ---------- the lighter file: exactly what stands on the scale ---------- */
function pack(doc) {
  const { json } = doc, j = structuredClone(json), chunks = [], views = [], accessors = [], kept = new Map(); let at = 0
  const put = (bytes, more) => { chunks.push(bytes); views.push({ buffer: 0, byteOffset: at, byteLength: bytes.length, ...more }); at += bytes.length; const gap = -at & 3; if (gap) { chunks.push(new Uint8Array(gap)); at += gap } return views.length - 1 }
  const write = (a, data, corner) => { // corners of a shape must start on a multiple of four
    const each = data.byteLength / a.count, step = corner ? each + 3 & ~3 : each; let b = bytesOf(data)
    if (step !== each) { const wide = new Uint8Array(step * a.count); for (let i = 0; i < a.count; i++) wide.set(b.subarray(i * each, i * each + each), i * step); b = wide }
    const { sparse, byteOffset, ...rest } = a; return accessors.push({ ...rest, bufferView: put(b, step !== each ? { byteStride: step } : {}) }) - 1
  }
  const keep = (i, corner) => { if (!kept.has(i)) kept.set(i, write(json.accessors[i], read(doc, i), corner)); return kept.get(i) }
  const some = (i, slim, key) => { // the corners that are left after slimming
    const a = json.accessors[i], n = WIDE[a.type], fresh = key === 'NORMAL' && slim.nor, all = fresh ? null : read(doc, i), out = fresh ? slim.nor : new all.constructor(slim.from.length * n)
    if (!fresh) slim.from.forEach((v, k) => { for (let c = 0; c < n; c++) out[k * n + c] = all[v * n + c] })
    const b = { ...a, count: slim.from.length }; if (fresh) { b.componentType = 5126; delete b.normalized; delete b.min; delete b.max }
    if (key === 'POSITION') { b.min = [1 / 0, 1 / 0, 1 / 0]; b.max = [-1 / 0, -1 / 0, -1 / 0]; out.forEach((v, k) => { b.min[k % 3] = Math.min(b.min[k % 3], v); b.max[k % 3] = Math.max(b.max[k % 3], v) }) }
    return write(b, out, true)
  }
  const every = (o, fn) => Object.fromEntries(Object.entries(o).map(([k, i]) => [k, fn(i, k)]))
  const meshes = [], made = new Map(), mats = new Map(), texs = new Map(), arts = new Map(), materials = [], textures = [], images = []
  const picture = i => { if (!arts.has(i)) { const p = doc.pictures[i], q = p.small || p, { uri, ...rest } = json.images[i]; arts.set(i, images.push({ ...rest, mimeType: q.kind || p.kind, bufferView: put(q.bytes) }) - 1) } return arts.get(i) }
  const texture = i => { if (!texs.has(i)) { const t = structuredClone(json.textures[i]); if (t.source != null) t.source = picture(t.source); for (const e of Object.values(t.extensions || {})) if (e.source != null) e.source = picture(e.source); texs.set(i, textures.push(t) - 1) } return texs.get(i) }
  const material = i => { if (i == null) return i; if (!mats.has(i)) { const m = structuredClone(json.materials[i]); eachTexture(m, t => { t.index = texture(t.index) }); mats.set(i, materials.push(m) - 1) } return mats.get(i) }
  ;(json.nodes || []).forEach((node, n) => {
    if (node.mesh == null) return
    const here = doc.parts.filter(p => p.node === n), sign = node.mesh + ':' + here.map(p => p.lifted ? 'x' : p.slim ? p.id : '-')
    if (!made.has(sign)) {
      const mesh = json.meshes[node.mesh], prims = mesh.primitives.map((prim, k) => {
        const p = here.find(p => p.k === k); if (p?.lifted) return null
        const o = { ...prim }, slim = p?.slim; if (prim.material != null) o.material = material(prim.material)
        o.attributes = every(prim.attributes, (i, key) => slim ? some(i, slim, key) : keep(i, true))
        if (prim.targets) o.targets = prim.targets.map(t => every(t, i => slim ? some(i, slim) : keep(i, true)))
        if (slim) { const big = slim.from.length > 65535; o.indices = write({ componentType: big ? 5125 : 5123, type: 'SCALAR', count: slim.index.length }, big ? slim.index : Uint16Array.from(slim.index)); delete o.mode } else if (prim.indices != null) o.indices = keep(prim.indices)
        return o
      }).filter(Boolean)
      made.set(sign, prims.length ? meshes.push({ ...mesh, primitives: prims }) - 1 : -1)
    }
    if (made.get(sign) < 0) { delete j.nodes[n].mesh; delete j.nodes[n].skin } else j.nodes[n].mesh = made.get(sign)
  })
  const before = at
  for (const s of j.skins || []) if (s.inverseBindMatrices != null) s.inverseBindMatrices = keep(s.inverseBindMatrices)
  for (const a of j.animations || []) for (const s of a.samplers) { s.input = keep(s.input); s.output = keep(s.output) }
  const moves = at - before
  Object.assign(j, { meshes, materials, textures, images, accessors, bufferViews: views, buffers: [{ byteLength: at }] })
  for (const k of ['meshes', 'materials', 'textures', 'images', 'accessors', 'bufferViews']) if (!j[k].length) delete j[k]
  if (!at) delete j.buffers
  let list = new TextEncoder().encode(JSON.stringify(j)); if (list.length & 3) { const w = new Uint8Array(list.length + 3 & ~3).fill(32); w.set(list); list = w }
  const size = 20 + list.length + (at ? 8 + at : 0), out = new Uint8Array(size), v = new DataView(out.buffer)
  ;[0x46546C67, 2, size, list.length, 0x4E4F534A].forEach((n, i) => v.setUint32(i * 4, n, true)); out.set(list, 20)
  if (at) { let to = 20 + list.length; v.setUint32(to, at, true); v.setUint32(to + 4, 0x004E4942, true); to += 8; for (const c of chunks) { out.set(c, to); to += c.length } }
  return { bytes: out, moves, list: list.length }
}
/* ---------- fewer triangles ---------- */
/* corners that sit in the same place get the same number */
function samePlaces(pos) {
  const n = pos.length / 3, bits = new Uint32Array(pos.buffer, pos.byteOffset, pos.length), size = 1 << Math.ceil(Math.log2(n * 2 + 2)), table = new Int32Array(size).fill(-1), out = new Uint32Array(n); let count = 0
  const first = []
  for (let i = 0; i < n; i++) {
    const a = bits[i * 3] === 0x80000000 ? 0 : bits[i * 3], b = bits[i * 3 + 1] === 0x80000000 ? 0 : bits[i * 3 + 1], c = bits[i * 3 + 2] === 0x80000000 ? 0 : bits[i * 3 + 2]
    let h = Math.imul(a ^ a >>> 15, 73856093) ^ Math.imul(b ^ b >>> 13, 19349663) ^ Math.imul(c ^ c >>> 14, 83492791); h = (h ^ h >>> 16) & size - 1
    for (;;) { const k = table[h]; if (k < 0) { table[h] = i; out[i] = count++; first.push(i); break } if (pos[k * 3] === pos[i * 3] && pos[k * 3 + 1] === pos[i * 3 + 1] && pos[k * 3 + 2] === pos[i * 3 + 2]) { out[i] = out[k]; break } h = h + 1 & size - 1 }
  }
  return { at: out, count, first }
}
function faceNormal(pos, a, b, c) {
  const x = pos[a * 3], y = pos[a * 3 + 1], z = pos[a * 3 + 2], ux = pos[b * 3] - x, uy = pos[b * 3 + 1] - y, uz = pos[b * 3 + 2] - z, vx = pos[c * 3] - x, vy = pos[c * 3 + 1] - y, vz = pos[c * 3 + 2] - z
  return [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]
}
/* merges corners that only differ by a small bend; a real crease or a cut in the picture stays */
function weld({ pos, index, uv, nor }, bend = .8) {
  const spots = samePlaces(pos), n = index.length, corner = new Uint32Array(n), next = new Int32Array(n), head = new Int32Array(spots.count).fill(-1), from = [], out = [], sums = []
  const way = nor ? i => [nor[index[i] * 3], nor[index[i] * 3 + 1], nor[index[i] * 3 + 2]] : i => { const t = i - i % 3; return unit(faceNormal(pos, index[t], index[t + 1], index[t + 2])) }
  for (let i = 0; i < n; i++) {
    const v = index[i], s = spots.at[v], t = i - i % 3, big = long(faceNormal(pos, index[t], index[t + 1], index[t + 2])), d = way(i); let hit = -1
    for (let k = head[s]; k >= 0; k = next[k]) { const w = corner[k], f = from[w]; if ((!uv || Math.abs(uv[f * 2] - uv[v * 2]) + Math.abs(uv[f * 2 + 1] - uv[v * 2 + 1]) < 1e-4) && dot(sums[w].first, d) > bend) { hit = w; break } }
    if (hit < 0) { hit = from.length; from.push(v); sums.push({ first: d, all: [0, 0, 0] }); next[i] = head[s]; head[s] = i }
    corner[i] = hit; sums[hit].all = add(sums[hit].all, times(d, big || 1e-20))
  }
  sums.forEach(s => out.push(...unit(s.all)))
  return { from: Uint32Array.from(from), index: corner, nor: Float32Array.from(out), spot: Uint32Array.from(from, v => spots.at[v]), spots: spots.count }
}
function softNormals(shape) { // for shapes that came without any
  const w = weld({ pos: shape.pos, index: shape.index }, .7), pos = new Float32Array(w.from.length * 3)
  const o = new Float32Array(shape.pos.length); w.index.forEach((c, i) => { for (let k = 0; k < 3; k++) o[shape.index[i] * 3 + k] = w.nor[c * 3 + k] }); return o
}

/* Folds short edges away for as long as the surface moves less than `far` (in the model's own units). */
async function slim(shape, far, breathe = () => {}) {
  const w = weld(shape), { pos } = shape, N = w.spots, P = new Float64Array(N * 3), spot = w.spot
  w.from.forEach((v, i) => { for (let k = 0; k < 3; k++) P[spot[i] * 3 + k] = pos[v * 3 + k] })
  let tri = Uint32Array.from(w.index); const Q = new Float64Array(N * 11)
  const plane = (s, n, d, a) => { const o = s * 11, [x, y, z] = n; Q[o] += a * x * x; Q[o + 1] += a * x * y; Q[o + 2] += a * x * z; Q[o + 3] += a * x * d; Q[o + 4] += a * y * y; Q[o + 5] += a * y * z; Q[o + 6] += a * y * d; Q[o + 7] += a * z * z; Q[o + 8] += a * z * d; Q[o + 9] += a * d * d; Q[o + 10] += a }
  const spotOf = i => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]], face = (a, b, c) => faceNormal(P, a, b, c), key = (a, b) => a < b ? a * N + b : b * N + a
  const tidy = () => { let n = 0; for (let t = 0; t < tri.length; t += 3) { const a = spot[tri[t]], b = spot[tri[t + 1]], c = spot[tri[t + 2]]; if (a !== b && b !== c && a !== c) { tri[n++] = tri[t]; tri[n++] = tri[t + 1]; tri[n++] = tri[t + 2] } } tri = tri.slice(0, n) }
  tidy()
  for (let t = 0; t < tri.length; t += 3) { const s = [0, 1, 2].map(k => spot[tri[t + k]]), f = face(...s), area = long(f), n = unit(f), d = -dot(n, spotOf(s[0])); if (area) s.forEach(v => plane(v, n, d, area)) }
  const edges = new Map(); for (let t = 0; t < tri.length; t += 3) for (let k = 0; k < 3; k++) { const a = tri[t + k], b = tri[t + (k + 1) % 3], e = key(spot[a], spot[b]), was = edges.get(e); if (was) { was.n++; was.cut ||= !((was.a === a && was.b === b) || (was.a === b && was.b === a)) } else edges.set(e, { n: 1, a, b, t, cut: false }) }
  for (const e of edges.values()) if (e.n === 1 || e.cut) { const a = spot[e.a], b = spot[e.b], pa = spotOf(a), along = sub(spotOf(b), pa), n = unit(cross(along, unit(face(...[0, 1, 2].map(k => spot[tri[e.t + k]]))))), d = -dot(n, pa), heavy = dot(along, along) * (e.n === 1 ? 6 : 2); plane(a, n, d, heavy); plane(b, n, d, heavy) }
  const cost = (a, b) => { const q = k => Q[a * 11 + k] + Q[b * 11 + k], [x, y, z] = spotOf(b); return Math.max(0, q(0) * x * x + 2 * q(1) * x * y + 2 * q(2) * x * z + 2 * q(3) * x + q(4) * y * y + 2 * q(5) * y * z + 2 * q(6) * y + q(7) * z * z + 2 * q(8) * z + q(9)) / (q(10) || 1) }
  const limit = far * far; let worst = 0
  for (let round = 0; round < 60; round++) {
    await breathe(tri.length / 3)
    const start = new Uint32Array(N + 1), list = new Uint32Array(tri.length); for (const c of tri) start[spot[c] + 1]++
    for (let i = 0; i < N; i++) start[i + 1] += start[i]
    const fill = start.slice(); tri.forEach((c, i) => { list[fill[spot[c]]++] = i })
    const near = new Map(), times2 = [], low = [], high = [], both2 = [], kinds = new Uint8Array(N), met = new Uint8Array(w.from.length); for (const c of tri) if (!met[c]) { met[c] = 1; kinds[spot[c]]++ }
    for (let t = 0; t < tri.length; t += 3) for (let k = 0; k < 3; k++) { let a = tri[t + k], b = tri[t + (k + 1) % 3]; if (spot[a] > spot[b]) [a, b] = [b, a]; const e = key(spot[a], spot[b]), i = near.get(e); if (i == null) { near.set(e, low.length); times2.push(1); low.push(a); high.push(b); both2.push(0) } else { times2[i]++; if (low[i] !== a) both2[i] |= 1; if (high[i] !== b) both2[i] |= 2 } }
    const edgeSpot = new Uint8Array(N); near.forEach((i, e) => { if (times2[i] !== 2) { edgeSpot[e % N] = 1; edgeSpot[Math.floor(e / N)] = 1 } })
    const best = new Float64Array(N).fill(1 / 0), to = new Int32Array(N).fill(-1)
    near.forEach((i, e) => { const n = times2[i], a = Math.floor(e / N), b = e % N; for (const [u, v, bit] of [[a, b, 1], [b, a, 2]]) { if (n > 2 || (edgeSpot[u] && n !== 1) || kinds[u] > (both2[i] & bit ? 2 : 1)) continue; // a sharp edge or a picture seam only folds along itself
      const c = cost(u, v); if (c < best[u]) { best[u] = c; to[u] = v } } })
    const wish = []; for (let i = 0; i < N; i++) if (to[i] >= 0 && best[i] <= limit) wish.push(i)
    if (!wish.length) break
    wish.sort((a, b) => best[a] - best[b]); const enough = Math.max(best[wish[wish.length * .4 | 0]] * 1.6, limit * .002), locked = new Uint8Array(N), swap = new Map(); let done = 0
    for (const u of wish) {
      const v = to[u]; if (best[u] > enough && done > wish.length * .04) break; if (locked[u] || locked[v]) continue
      const ring = new Set(), other = new Set(), map = new Map(); let ok = true, both = 0
      for (let i = start[u]; i < start[u + 1]; i++) { const c = list[i], t = c - c % 3; let hit = -1; for (let k = 0; k < 3; k++) { const s = spot[tri[t + k]]; if (s !== u) ring.add(s); if (s === v) hit = tri[t + k] } if (hit >= 0) { both++; if (map.has(tri[c]) && map.get(tri[c]) !== hit) ok = false; map.set(tri[c], hit) } }
      for (let i = start[v]; i < start[v + 1] && ok; i++) { const t = list[i] - list[i] % 3; for (let k = 0; k < 3; k++) { const s = spot[tri[t + k]]; if (s !== v && s !== u && ring.has(s)) other.add(s) } }
      if (!ok || other.size !== both) continue // folding here would pinch the surface
      for (let i = start[u]; i < start[u + 1] && ok; i++) {
        const c = list[i], t = c - c % 3, s = [0, 1, 2].map(k => spot[tri[t + k]]); if (s.includes(v)) continue
        if (!map.has(tri[c]) || s.some(x => locked[x])) { ok = false; break }
        const a = face(...s), b = face(...s.map(x => x === u ? v : x)); if (dot(a, b) <= .25 * long(a) * long(b)) ok = false
      }
      if (!ok) continue
      for (let k = 0; k < 11; k++) Q[v * 11 + k] += Q[u * 11 + k]
      map.forEach((b, a) => swap.set(a, b)); locked[u] = locked[v] = 1; ring.forEach(s => { locked[s] = 1 }); worst = Math.max(worst, best[u]); done++
    }
    if (swap.size) { for (let i = 0; i < tri.length; i++) if (swap.has(tri[i])) tri[i] = swap.get(tri[i]); tidy() } else break
  }
  const seen = new Map(), from = [], nor = []; const index = Uint32Array.from(tri, c => { if (!seen.has(c)) { seen.set(c, from.length); from.push(w.from[c]); nor.push(w.nor[c * 3], w.nor[c * 3 + 1], w.nor[c * 3 + 2]) } return seen.get(c) })
  return { from: Uint32Array.from(from), index, nor: Float32Array.from(nor), moved: Math.sqrt(worst) }
}
const pick = (list, wide, from) => { if (!list) return null; const o = new Float32Array(from.length * wide); from.forEach((v, i) => { for (let k = 0; k < wide; k++) o[i * wide + k] = list[v * wide + k] }); return o }
const slimShape = (s, t) => ({ pos: pick(s.pos, 3, t.from), nor: t.nor, uv: pick(s.uv, 2, t.from), tint: pick(s.tint, s.tintWide, t.from), tintWide: s.tintWide, bones: pick(s.bones, 4, t.from), pull: pick(s.pull, 4, t.from), index: t.index })

/* ---------- shapes made from rules ---------- */
function sheet(rule, across, up) { // rule(u, v) gives a point; both run from 0 to 1
  const pos = [], uv = [], index = []
  for (let j = 0; j <= up; j++) for (let i = 0; i <= across; i++) { pos.push(...rule(i / across, j / up)); uv.push(i / across, 1 - j / up) }
  for (let j = 0; j < up; j++) for (let i = 0; i < across; i++) { const a = j * (across + 1) + i, b = a + across + 1; index.push(a, a + 1, b + 1, a, b + 1, b) }
  const s = { pos: Float32Array.from(pos, v => Math.round(v * 1e5) / 1e5), uv: Float32Array.from(uv), index: Uint32Array.from(index) }
  const keep = []; for (let t = 0; t < s.index.length; t += 3) if (long(faceNormal(s.pos, s.index[t], s.index[t + 1], s.index[t + 2])) > 1e-9) keep.push(s.index[t], s.index[t + 1], s.index[t + 2]); s.index = Uint32Array.from(keep)
  const w = weld({ ...s, uv: null }, .72), o = { pos: pick(s.pos, 3, w.from), uv: pick(s.uv, 2, w.from), nor: w.nor, index: w.index }; return o
}
const TAU = Math.PI * 2
const along = (points, v) => { const f = v * (points.length - 1), i = Math.min(points.length - 2, f | 0), t = f - i; return points[i].map((a, k) => mix(a, points[i + 1][k], t)) }
const lathe = (profile, around) => sheet((u, v) => { const [r, y] = along(profile, v), a = -u * TAU; return [Math.cos(a) * r, y, Math.sin(a) * r] }, around, profile.length - 1)
function tube(points, r, around, closed = true) {
  const n = points.length, dirs = points.map((p, i) => unit(sub(points[Math.min(n - 1, i + 1)], points[Math.max(0, i - 1)]))); let x = unit(cross(Math.abs(dirs[0][1]) > .9 ? [1, 0, 0] : [0, 1, 0], dirs[0]))
  const frames = dirs.map(d => { x = unit(sub(x, times(d, dot(x, d)))); return [x, cross(d, x)] }), extra = closed ? 1 : 0
  return sheet((u, v) => { const k = Math.round(v * (n - 1 + 2 * extra)) - extra, i = clamp(k, 0, n - 1), R = k < 0 || k > n - 1 ? 0 : typeof r === 'function' ? r(i / (n - 1)) : r, a = u * TAU, [f, g] = frames[i]; return add(points[i], add(times(f, Math.cos(a) * R), times(g, Math.sin(a) * R))) }, around, n - 1 + 2 * extra)
}
function rounded(rings, around) { // rings: [height, half width, half depth, corner, push back]
  return sheet((u, v) => { const [y, w, d, r, back = 0] = along(rings, v), a = -u * TAU, c = Math.cos(a), s = Math.sin(a), f = p => Math.sign(p) * Math.min(1, Math.abs(p) * 1), n = Math.max(2, 2 + (Math.min(w, d) - r) * 1.1), k = Math.pow(Math.pow(Math.abs(c), n) + Math.pow(Math.abs(s), n), -1 / n); return [f(c) * k * w, y, f(s) * k * d - back] }, around, rings.length - 1)
}
const curve = (rule, n) => Array.from({ length: n + 1 }, (_, i) => rule(i / n))
function joined(...shapes) { const o = { pos: [], nor: [], uv: [], index: [] }; for (const s of shapes) { const b = o.pos.length / 3; for (const k of ['pos', 'nor', 'uv']) for (const v of s[k]) o[k].push(v); for (const i of s.index) o.index.push(i + b) } return { pos: Float32Array.from(o.pos), nor: Float32Array.from(o.nor), uv: Float32Array.from(o.uv), index: Uint32Array.from(o.index) } }
function shifted(s, m) { const o = { ...s, pos: new Float32Array(s.pos.length), nor: new Float32Array(s.nor.length) }, z = [m[12], m[13], m[14]]; for (let i = 0; i < s.pos.length; i += 3) { o.pos.set(move(m, s.pos.subarray(i, i + 3)), i); o.nor.set(unit(sub(move(m, s.nor.subarray(i, i + 3)), z)), i) } return o }
