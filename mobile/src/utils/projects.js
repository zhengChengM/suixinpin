const INDEX_KEY = 'pd:index'
const DATA_PREFIX = 'pd:project:'
const SEED_FLAG = 'pd:seeded'

const store = {
  get(key) {
    try {
      const raw = uni.getStorageSync(key)
      // 部分端（抖音小程序）取回的是字符串，这里统一还原成对象
      if (raw && typeof raw === 'string') {
        const text = raw.trim()
        if (text[0] === '{' || text[0] === '[') {
          try {
            return JSON.parse(text)
          } catch (e) {
            return raw
          }
        }
      }
      return raw
    } catch (e) {
      return ''
    }
  },
  set(key, value) {
    try {
      uni.setStorageSync(key, value)
    } catch (e) {
      // 存储异常时静默失败，避免打断创作
    }
  },
  remove(key) {
    try {
      uni.removeStorageSync(key)
    } catch (e) {
      // ignore
    }
  }
}

function readIndex() {
  const raw = store.get(INDEX_KEY)
  return Array.isArray(raw) ? raw : []
}

function writeIndex(list) {
  store.set(INDEX_KEY, list)
}

// 历史数据兜底：早期版本的作品索引里没有豆子数/缩略图，读取列表时按作品数据补齐
function ensureMeta(list) {
  let changed = false
  for (let i = 0; i < list.length; i++) {
    const meta = list[i]
    if (meta.preview && typeof meta.beadCount === 'number') continue
    const data = getProject(meta.id)
    if (!data) continue
    const cells = data.cells || []
    meta.beadCount = cells.length
    meta.preview = buildPreview(cells, 8)
    if (!meta.title) meta.title = data.title || '未命名作品'
    if (!meta.updatedAt) meta.updatedAt = data.updatedAt || Date.now()
    if (!meta.createdAt) meta.createdAt = meta.updatedAt
    changed = true
  }
  return changed
}

export function listProjects() {
  const all = readIndex()
  const list = all.filter((item) => !item.deletedAt)
  if (ensureMeta(list)) writeIndex(all)
  return list.sort((a, b) => b.updatedAt - a.updatedAt)
}

export function listTrashed() {
  const all = readIndex()
  const list = all.filter((item) => !!item.deletedAt)
  if (ensureMeta(list)) writeIndex(all)
  return list.sort((a, b) => b.deletedAt - a.deletedAt)
}

// 含回收站在内的全部作品索引，用于按 remoteId 匹配（回收站里的也要匹配上，避免重复拉取）
export function listAllIndex() {
  return readIndex()
}

export function getProject(id) {
  if (!id) return null
  const raw = store.get(DATA_PREFIX + id)
  if (!raw || !Array.isArray(raw.cells)) return null
  return raw
}

export function createProject(title) {
  const now = Date.now()
  const meta = {
    id: 'p' + now.toString(36) + Math.floor(Math.random() * 900 + 100).toString(36),
    title: title || '未命名作品',
    beadCount: 0,
    preview: [],
    updatedAt: now,
    createdAt: now
  }
  const list = readIndex()
  list.unshift(meta)
  writeIndex(list)
  store.set(DATA_PREFIX + meta.id, { id: meta.id, title: meta.title, cells: [] })
  return meta
}

export function saveProject({ id, title, cells, referenceImage }) {
  if (!id) return
  const now = Date.now()
  const prev = getProject(id)
  const ref = referenceImage !== undefined ? referenceImage : (prev && prev.referenceImage) || ''
  const list = readIndex()
  const index = list.findIndex((item) => item.id === id)
  const meta = index >= 0 ? list[index] : { id, createdAt: now }
  meta.title = title || meta.title || '未命名作品'
  meta.beadCount = cells.length
  meta.preview = buildPreview(cells, 8)
  meta.updatedAt = now
  if (ref) meta.hasReference = true
  else delete meta.hasReference
  if (index >= 0) list[index] = meta
  else list.unshift(meta)
  writeIndex(list)
  store.set(DATA_PREFIX + id, {
    id,
    title: meta.title,
    cells,
    referenceImage: ref,
    updatedAt: now
  })
  return meta
}

export function deleteProject(id) {
  writeIndex(readIndex().filter((item) => item.id !== id))
  store.remove(DATA_PREFIX + id)
}

export function renameProject(id, title) {
  const name = String(title || '').trim()
  if (!id || !name) return
  const list = readIndex()
  const meta = list.find((item) => item.id === id)
  if (meta) {
    meta.title = name
    writeIndex(list)
  }
  const data = getProject(id)
  if (data) {
    data.title = name
    store.set(DATA_PREFIX + id, data)
  }
}

export function duplicateProject(id) {
  const data = getProject(id)
  if (!data) return null
  const meta = createProject((data.title || '未命名作品') + ' 副本')
  saveProject({ id: meta.id, title: meta.title, cells: data.cells || [] })
  return meta
}

export function setProjectCover(id, cover) {
  const list = readIndex()
  const meta = list.find((item) => item.id === id)
  if (!meta) return
  meta.cover = cover || ''
  writeIndex(list)
}

export function setProjectRemoteId(id, remoteId) {
  const list = readIndex()
  const meta = list.find((item) => item.id === id)
  if (!meta) return
  meta.remoteId = remoteId
  writeIndex(list)
}

export function getProjectMeta(id) {
  return readIndex().find((item) => item.id === id) || null
}

// 移入回收站：保留数据，只打上删除时间
export function trashProject(id) {
  const list = readIndex()
  const meta = list.find((item) => item.id === id)
  if (!meta) return
  meta.deletedAt = Date.now()
  writeIndex(list)
}

export function restoreProject(id) {
  const list = readIndex()
  const meta = list.find((item) => item.id === id)
  if (!meta) return
  delete meta.deletedAt
  meta.updatedAt = Date.now()
  writeIndex(list)
}

export function purgeProject(id) {
  deleteProject(id)
}

// 批量移入回收站
export function trashProjects(ids) {
  if (!ids || !ids.length) return 0
  const list = readIndex()
  const now = Date.now()
  let count = 0
  for (let i = 0; i < list.length; i++) {
    if (ids.indexOf(list[i].id) >= 0 && !list[i].deletedAt) {
      list[i].deletedAt = now
      count += 1
    }
  }
  if (count) writeIndex(list)
  return count
}

// 一键清空回收站：连同作品数据一起删掉
export function emptyTrash() {
  const all = readIndex()
  const kept = all.filter((item) => !item.deletedAt)
  const removed = all.length - kept.length
  for (let i = 0; i < all.length; i++) {
    if (all[i].deletedAt) store.remove(DATA_PREFIX + all[i].id)
  }
  if (removed) writeIndex(kept)
  return removed
}

// 把任意坐标范围的拼豆压缩成 size×size 的缩略图色块，用于首页作品预览
export function buildPreview(cells, size = 8) {
  if (!cells || !cells.length) return []
  let minX = Infinity
  let maxX = -Infinity
  let minY = Infinity
  let maxY = -Infinity
  for (let i = 0; i < cells.length; i++) {
    const x = cells[i][0]
    const y = cells[i][1]
    if (x < minX) minX = x
    if (x > maxX) maxX = x
    if (y < minY) minY = y
    if (y > maxY) maxY = y
  }
  const w = maxX - minX + 1 || 1
  const h = maxY - minY + 1 || 1
  const out = new Array(size * size).fill(null)
  for (let i = 0; i < cells.length; i++) {
    const x = cells[i][0]
    const y = cells[i][1]
    const color = cells[i][2]
    const gx = Math.min(size - 1, Math.floor(((x - minX) / w) * size))
    const gy = Math.min(size - 1, Math.floor(((y - minY) / h) * size))
    out[gy * size + gx] = color
  }
  return out
}

export function formatTime(ts) {
  if (!ts) return ''
  const diff = Date.now() - ts
  if (diff < 60 * 1000) return '刚刚'
  if (diff < 60 * 60 * 1000) return Math.floor(diff / 60000) + ' 分钟前'
  if (diff < 24 * 60 * 60 * 1000) return Math.floor(diff / 3600000) + ' 小时前'
  if (diff < 7 * 24 * 60 * 60 * 1000) return Math.floor(diff / 86400000) + ' 天前'
  const d = new Date(ts)
  return `${d.getMonth() + 1}月${d.getDate()}日`
}

// 首次启动生成示例爱心作品，避免首页空空荡荡
export function seedDemoProject() {
  const seeded = !!store.get(SEED_FLAG)
  if (seeded) return
  store.set(SEED_FLAG, 1)
  if (listProjects().length) return

  const rows = [
    [0, 1, 1, 0, 0, 0, 1, 1, 0],
    [1, 1, 1, 1, 0, 1, 1, 1, 1],
    [1, 1, 1, 1, 1, 1, 1, 1, 1],
    [1, 1, 1, 1, 1, 1, 1, 1, 1],
    [0, 1, 1, 1, 1, 1, 1, 1, 0],
    [0, 0, 1, 1, 1, 1, 1, 0, 0],
    [0, 0, 0, 1, 1, 1, 0, 0, 0],
    [0, 0, 0, 0, 1, 0, 0, 0, 0]
  ]
  const cells = []
  for (let y = 0; y < rows.length; y++) {
    for (let x = 0; x < rows[y].length; x++) {
      if (rows[y][x]) cells.push([x - 4, y - 4, '#E8557F'])
    }
  }
  const meta = createProject('小爱心 · 示例')
  saveProject({ id: meta.id, title: '小爱心 · 示例', cells })
}
