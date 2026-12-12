// 导出渲染：成品图 / 编号图（H5 下载 PNG，App 保存到相册）
import { BEAD_COLORS } from './palette'

const FONT = '"PingFang SC", "Microsoft YaHei", system-ui, -apple-system, sans-serif'
const CODE_MAP = new Map(BEAD_COLORS.map((c) => [c.hex.toUpperCase(), c.code]))
const NAME_MAP = new Map(BEAD_COLORS.map((c) => [c.hex.toUpperCase(), c.name]))

const ART_BG = '#FAF8F4'

function normalize(cells) {
  const list = []
  const colors = new Map()
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  for (let i = 0; i < cells.length; i++) {
    const x = cells[i][0]
    const y = cells[i][1]
    const hex = String(cells[i][2]).toUpperCase()
    list.push({ x, y, hex })
    colors.set(hex, (colors.get(hex) || 0) + 1)
    if (x < minX) minX = x
    if (x > maxX) maxX = x
    if (y < minY) minY = y
    if (y > maxY) maxY = y
  }
  return { list, colors, minX, minY, cols: maxX - minX + 1, rows: maxY - minY + 1 }
}

function isLight(hex) {
  const n = parseInt(hex.slice(1), 16)
  const r = (n >> 16) & 255
  const g = (n >> 8) & 255
  const b = n & 255
  return 0.299 * r + 0.587 * g + 0.114 * b > 168
}

// ---------- 场景构建（两端共用同一套布局与绘制指令） ----------

function artScene(data, maxSize, cellCap = 42) {
  // 成品图与编号图使用同一套边界：按豆子所在的分块（10 格）对齐
  const bounds = resolveBounds(data)
  const minX = bounds.minX
  const minY = bounds.minY
  const cols = bounds.cols
  const rows = bounds.rows
  const cell = Math.max(16, Math.min(cellCap, Math.floor(maxSize / Math.max(cols, rows))))
  const pad = Math.round(cell * 1.5)
  const width = cols * cell + pad * 2
  const height = rows * cell + pad * 2
  const radius = cell * 0.46
  const hole = radius * 0.27
  const ops = [{ t: 'fill', c: ART_BG }]

  // 拼豆板底纹
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      ops.push({
        t: 'dot',
        x: pad + c * cell + cell / 2,
        y: pad + r * cell + cell / 2,
        r: cell * 0.055,
        c: 'rgba(20, 22, 26, 0.055)'
      })
    }
  }

  const pos = (b) => ({
    x: pad + (b.x - minX) * cell + cell / 2,
    y: pad + (b.y - minY) * cell + cell / 2
  })

  // 豆子本体（带投影）
  ops.push({ t: 'shadow', on: true, blur: cell * 0.16, oy: cell * 0.07, c: 'rgba(24, 26, 30, 0.18)' })
  for (let i = 0; i < data.list.length; i++) {
    const p = pos(data.list[i])
    ops.push({ t: 'circle', x: p.x, y: p.y, r: radius, c: data.list[i].hex })
  }
  ops.push({ t: 'shadow', on: false })

  // 描边、高光、豆孔
  for (let i = 0; i < data.list.length; i++) {
    const p = pos(data.list[i])
    ops.push({
      t: 'circle',
      x: p.x,
      y: p.y,
      r: radius,
      c: data.list[i].hex,
      stroke: 'rgba(20, 22, 26, 0.14)',
      lw: Math.max(1, cell * 0.028)
    })
    ops.push({
      t: 'gradCircle',
      x: p.x,
      y: p.y,
      r: radius,
      fx: p.x - radius * 0.35,
      fy: p.y - radius * 0.4,
      stops: [
        [0, 'rgba(255, 255, 255, 0.42)'],
        [0.55, 'rgba(255, 255, 255, 0.06)'],
        [1, 'rgba(0, 0, 0, 0.06)']
      ]
    })
    ops.push({ t: 'dot', x: p.x, y: p.y, r: hole, c: ART_BG })
    ops.push({
      t: 'circle',
      x: p.x,
      y: p.y,
      r: hole,
      c: null,
      stroke: 'rgba(20, 22, 26, 0.1)',
      lw: Math.max(1, cell * 0.02)
    })
  }

  // 边界：沿导出范围（豆子所在格 / 分块）的外接矩形描一圈，图片外围再留白
  ops.push({
    t: 'strokeRect',
    x: pad + 0.5,
    y: pad + 0.5,
    w: cols * cell - 1,
    h: rows * cell - 1,
    c: 'rgba(20, 22, 26, 0.16)',
    lw: Math.max(1, cell * 0.04)
  })

  return { width, height, ops }
}

// 边界按「豆子所在的方块」确定：大图对齐到 10 格分块，小图对齐到整格
function resolveBounds(data) {
  const BLOCK = 10
  const needBlock = data.cols > 24 || data.rows > 24
  if (!needBlock) {
    return { minX: data.minX, minY: data.minY, cols: data.cols, rows: data.rows, block: false }
  }
  const minX = Math.floor(data.minX / BLOCK) * BLOCK
  const minY = Math.floor(data.minY / BLOCK) * BLOCK
  const maxX = Math.ceil((data.minX + data.cols) / BLOCK) * BLOCK
  const maxY = Math.ceil((data.minY + data.rows) / BLOCK) * BLOCK
  return { minX, minY, cols: maxX - minX, rows: maxY - minY, block: true }
}

function chartScene(data, options, maxSize, cellCap = 46) {
  // 导出边界不紧贴豆子，而是扩展到豆子所在的分块边界，保证区块完整
  const bounds = resolveBounds(data)
  const minX = bounds.minX
  const minY = bounds.minY
  const cols = bounds.cols
  const rows = bounds.rows
  const cell = Math.max(22, Math.min(cellCap, Math.floor(maxSize / Math.max(cols, rows))))
  const pad = Math.round(cell * 1.1)
  // 左侧留出标尺行号，顶部留出列号与分块字母
  const gutter = Math.round(cell * 1.05)
  const rulerTop = Math.round(cell * 1.15)
  const gridW = cols * cell
  const gridH = rows * cell
  const gridX = pad + gutter
  const BLOCK = 10
  const showBlock = bounds.block

  const codes = Array.from(data.colors.keys()).sort((a, b) =>
    (CODE_MAP.get(a) || '').localeCompare(CODE_MAP.get(b) || '')
  )

  const contentW = Math.max(gridW + gutter, 600)
  const width = contentW + pad * 2
  const headerH = Math.round(cell * 1.8)
  const legendCols = 3
  const legendTitleH = 40
  const legendItemH = 30
  const legendRows = Math.ceil(codes.length / legendCols)

  const gridTop = pad + headerH + rulerTop
  const legendTop = gridTop + gridH + Math.round(cell * 1.2)
  const height = legendTop + legendTitleH + legendRows * legendItemH + pad

  const ops = [{ t: 'fill', c: '#FFFFFF' }]

  // 标题
  ops.push({ t: 'text', x: pad, y: pad + cell * 0.5, text: options.title || '未命名作品', size: Math.round(cell * 0.62), weight: 700, color: '#1F2124' })
  ops.push({
    t: 'text',
    x: pad,
    y: pad + cell * 1.12,
    text: `编号图纸 · 共 ${data.list.length} 颗豆子 · ${cols} × ${rows} 格${
      showBlock ? `（按 ${BLOCK} 格分块）` : ''
    }`,
    size: Math.round(cell * 0.34),
    weight: 400,
    color: '#6B7280'
  })

  // 格子与色号
  for (let i = 0; i < data.list.length; i++) {
    const b = data.list[i]
    const x = gridX + (b.x - minX) * cell
    const y = gridTop + (b.y - minY) * cell
    ops.push({ t: 'rect', x, y, w: cell, h: cell, c: b.hex })
    const code = CODE_MAP.get(b.hex)
    if (!code) continue
    ops.push({
      t: 'text',
      x: x + cell / 2,
      y: y + cell / 2 + cell * 0.015,
      text: code,
      size: Math.round(cell * 0.29),
      weight: 600,
      color: isLight(b.hex) ? '#1F2124' : '#FFFFFF',
      align: 'center'
    })
  }

  // 网格线
  const lineC = 'rgba(24, 26, 30, 0.16)'
  for (let c = 0; c <= cols; c++) {
    const x = gridX + c * cell + 0.5
    ops.push({ t: 'line', x1: x, y1: gridTop, x2: x, y2: gridTop + gridH, c: lineC, lw: 1 })
  }
  for (let r = 0; r <= rows; r++) {
    const y = gridTop + r * cell + 0.5
    ops.push({ t: 'line', x1: gridX, y1: y, x2: gridX + gridW, y2: y, c: lineC, lw: 1 })
  }
  ops.push({ t: 'strokeRect', x: gridX, y: gridTop, w: gridW, h: gridH, c: 'rgba(24, 26, 30, 0.4)', lw: 1.5 })

  // 坐标标尺：每 5 格标号，方便按坐标找位置
  const rulerC = '#8A929B'
  const rulerSize = Math.round(cell * 0.3)
  for (let c = 5; c <= cols; c += 5) {
    ops.push({
      t: 'text',
      x: gridX + c * cell,
      y: gridTop - rulerTop * 0.22,
      text: String(c),
      size: rulerSize,
      weight: 600,
      color: rulerC,
      align: 'center'
    })
  }
  for (let r = 5; r <= rows; r += 5) {
    ops.push({
      t: 'text',
      x: gridX - Math.round(cell * 0.18),
      y: gridTop + r * cell,
      text: String(r),
      size: rulerSize,
      weight: 600,
      color: rulerC,
      align: 'right'
    })
  }

  // 分块：每 10 格加粗分隔，并给区块编号（A1、B2 ...）
  if (showBlock) {
    const blockC = 'rgba(24, 26, 30, 0.5)'
    for (let c = BLOCK; c < cols; c += BLOCK) {
      const x = gridX + c * cell + 0.5
      ops.push({ t: 'line', x1: x, y1: gridTop, x2: x, y2: gridTop + gridH, c: blockC, lw: 2 })
    }
    for (let r = BLOCK; r < rows; r += BLOCK) {
      const y = gridTop + r * cell + 0.5
      ops.push({ t: 'line', x1: gridX, y1: y, x2: gridX + gridW, y2: y, c: blockC, lw: 2 })
    }
    const blockFont = Math.round(cell * 0.34)
    for (let bx = 0; bx * BLOCK < cols; bx++) {
      const x = gridX + bx * BLOCK * cell + cell * 0.1
      ops.push({
        t: 'text',
        x: x,
        y: gridTop - rulerTop * 0.72,
        text: String.fromCharCode(65 + (bx % 26)) + (bx >= 26 ? bx + 1 : ''),
        size: blockFont,
        weight: 700,
        color: '#FF6A3D'
      })
    }
    for (let by = 0; by * BLOCK < rows; by++) {
      const y = gridTop + by * BLOCK * cell + cell * 0.1
      ops.push({
        t: 'text',
        x: pad + Math.round(cell * 0.08),
        y: y + cell * 0.34,
        text: String(by + 1),
        size: blockFont,
        weight: 700,
        color: '#FF6A3D'
      })
    }
  }

  // 色号对照
  ops.push({ t: 'text', x: pad, y: legendTop + 12, text: `色号对照（${codes.length} 色）`, size: Math.round(cell * 0.36), weight: 700, color: '#1F2124' })
  const colW = Math.min(200, contentW / legendCols)
  const itemFont = Math.round(cell * 0.3)
  const chip = Math.round(cell * 0.4)
  for (let i = 0; i < codes.length; i++) {
    const hex = codes[i]
    const x = pad + (i % legendCols) * colW
    const y = legendTop + legendTitleH + Math.floor(i / legendCols) * legendItemH
    ops.push({ t: 'rect', x, y: y - chip / 2, w: chip, h: chip, c: hex })
    ops.push({ t: 'strokeRect', x: x + 0.5, y: y - chip / 2 + 0.5, w: chip - 1, h: chip - 1, c: 'rgba(24, 26, 30, 0.18)', lw: 1 })
    ops.push({ t: 'text', x: x + chip + 8, y, text: CODE_MAP.get(hex) || '', size: itemFont, weight: 700, color: '#1F2124' })
    ops.push({
      t: 'text',
      x: x + chip + 8 + itemFont * 3.3,
      y,
      text: `${NAME_MAP.get(hex) || ''} ×${data.colors.get(hex)}`,
      size: itemFont,
      weight: 400,
      color: '#5C636B'
    })
  }

  return { width, height, ops }
}

export function buildScene(kind, cells, options = {}) {
  if (!cells || !cells.length) return null
  const data = normalize(cells)
  const maxSize = options.maxSize || 3600
  const cap = options.cellCap || (kind === 'art' ? 42 : 46)
  return kind === 'art'
    ? artScene(data, maxSize, cap)
    : chartScene(data, options, maxSize, cap)
}

// 按目标像素总量调整场景尺寸：小图放大、大图收缩，保证导出图片落在同一像素量级
export function fitPixels(scene, target = 1800000, maxScale = 4) {
  if (!scene || !scene.width || !scene.height) return scene
  let k = Math.sqrt(target / (scene.width * scene.height))
  if (k > maxScale) k = maxScale
  if (k > 0.98 && k < 1.02) return scene
  return scaleScene(scene, k)
}

// ---------- H5：DOM canvas ----------

export function paintSceneDom(scene) {
  if (typeof document === 'undefined' || !scene) return null
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(scene.width)
  canvas.height = Math.round(scene.height)
  const ctx = canvas.getContext('2d')
  ctx.textBaseline = 'middle'

  for (let i = 0; i < scene.ops.length; i++) {
    const op = scene.ops[i]
    switch (op.t) {
      case 'fill':
        ctx.fillStyle = op.c
        ctx.fillRect(0, 0, canvas.width, canvas.height)
        break
      case 'rect':
        ctx.fillStyle = op.c
        ctx.fillRect(op.x, op.y, op.w, op.h)
        break
      case 'strokeRect':
        ctx.strokeStyle = op.c
        ctx.lineWidth = op.lw || 1
        ctx.strokeRect(op.x, op.y, op.w, op.h)
        break
      case 'line':
        ctx.beginPath()
        ctx.moveTo(op.x1, op.y1)
        ctx.lineTo(op.x2, op.y2)
        ctx.strokeStyle = op.c
        ctx.lineWidth = op.lw || 1
        ctx.stroke()
        break
      case 'dot':
        ctx.beginPath()
        ctx.arc(op.x, op.y, op.r, 0, Math.PI * 2)
        ctx.fillStyle = op.c
        ctx.fill()
        break
      case 'circle':
        ctx.beginPath()
        ctx.arc(op.x, op.y, op.r, 0, Math.PI * 2)
        if (op.c) {
          ctx.fillStyle = op.c
          ctx.fill()
        }
        if (op.stroke) {
          ctx.strokeStyle = op.stroke
          ctx.lineWidth = op.lw || 1
          ctx.stroke()
        }
        break
      case 'gradCircle': {
        const g = ctx.createRadialGradient(op.fx, op.fy, op.r * 0.1, op.x, op.y, op.r * 0.98)
        for (let s = 0; s < op.stops.length; s++) g.addColorStop(op.stops[s][0], op.stops[s][1])
        ctx.beginPath()
        ctx.arc(op.x, op.y, op.r, 0, Math.PI * 2)
        ctx.fillStyle = g
        ctx.fill()
        break
      }
      case 'shadow':
        ctx.shadowColor = op.on ? op.c : 'transparent'
        ctx.shadowBlur = op.on ? op.blur : 0
        ctx.shadowOffsetY = op.on ? op.oy : 0
        break
      case 'text':
        ctx.font = `${op.weight || 400} ${op.size}px ${FONT}`
        ctx.fillStyle = op.color
        ctx.textAlign = op.align || 'left'
        ctx.fillText(op.text, op.x, op.y)
        break
    }
  }
  return canvas
}

// ---------- App：uni canvas ----------

// 按比例缩放整个场景（小程序原生画布必须完整处于屏幕内，否则超出的部分不会渲染）
export function scaleScene(scene, scale) {
  if (!scene || !scale || Math.abs(scale - 1) < 0.001) return scene
  const n = (v) => Math.round(v * scale * 100) / 100
  const keys = ['x', 'y', 'w', 'h', 'r', 'x1', 'y1', 'x2', 'y2', 'fx', 'fy', 'oy', 'blur']
  const ops = scene.ops.map((op) => {
    const o = Object.assign({}, op)
    for (let i = 0; i < keys.length; i++) {
      const k = keys[i]
      if (typeof o[k] === 'number') o[k] = n(o[k])
    }
    if (typeof o.lw === 'number') o.lw = Math.max(1, n(o.lw))
    if (typeof o.size === 'number') o.size = Math.max(6, n(o.size))
    return o
  })
  return { width: n(scene.width), height: n(scene.height), ops }
}

function parseHexColor(hex) {
  let h = String(hex || '#FFFFFF').replace('#', '')
  if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2]
  const n = parseInt(h.slice(0, 6), 16) || 0
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 }
}

function toHexColor(rgb) {
  const p = (v) => {
    const n = Math.max(0, Math.min(255, Math.round(v)))
    return n.toString(16).padStart(2, '0')
  }
  return '#' + p(rgb.r) + p(rgb.g) + p(rgb.b)
}

// 抖音 CanvasContext 对 rgba() 支持不稳定，半透明色按背景混合成不透明色
function solidColor(color, bg) {
  if (!color || String(color).indexOf('rgb') !== 0) return color
  const m = /^rgba?\(([^)]+)\)$/i.exec(color)
  if (!m) return color
  const parts = m[1].split(',').map((v) => parseFloat(v))
  const a = parts.length > 3 ? parts[3] : 1
  const base = parseHexColor(bg)
  return toHexColor({
    r: parts[0] * a + base.r * (1 - a),
    g: parts[1] * a + base.g * (1 - a),
    b: parts[2] * a + base.b * (1 - a)
  })
}

export function paintSceneUni(ctx, scene, useGradient = true, flatten = false) {
  let bg = '#FFFFFF'
  const col = (c) => (flatten ? solidColor(c, bg) : c)
  for (let i = 0; i < scene.ops.length; i++) {
    const op = scene.ops[i]
    switch (op.t) {
      case 'fill':
        bg = op.c
        ctx.setFillStyle(col(op.c))
        ctx.fillRect(0, 0, scene.width, scene.height)
        break
      case 'rect':
        ctx.setFillStyle(col(op.c))
        ctx.fillRect(op.x, op.y, op.w, op.h)
        break
      case 'strokeRect':
        ctx.setStrokeStyle(col(op.c))
        ctx.setLineWidth(op.lw || 1)
        ctx.strokeRect(op.x, op.y, op.w, op.h)
        break
      case 'line':
        ctx.beginPath()
        ctx.moveTo(op.x1, op.y1)
        ctx.lineTo(op.x2, op.y2)
        ctx.setStrokeStyle(col(op.c))
        ctx.setLineWidth(op.lw || 1)
        ctx.stroke()
        break
      case 'dot':
        ctx.beginPath()
        ctx.arc(op.x, op.y, op.r, 0, Math.PI * 2)
        ctx.setFillStyle(col(op.c))
        ctx.fill()
        break
      case 'circle':
        ctx.beginPath()
        ctx.arc(op.x, op.y, op.r, 0, Math.PI * 2)
        if (op.c) {
          ctx.setFillStyle(col(op.c))
          ctx.fill()
        }
        if (op.stroke) {
          ctx.setStrokeStyle(col(op.stroke))
          ctx.setLineWidth(op.lw || 1)
          ctx.stroke()
        }
        break
      case 'gradCircle': {
        // 抖音 CanvasContext 没有圆形渐变，且半透明高光不可靠，直接跳过
        if (flatten) break
        if (!useGradient || typeof ctx.createCircularGradient !== 'function') {
          ctx.beginPath()
          ctx.arc(op.x, op.y, op.r, 0, Math.PI * 2)
          ctx.setFillStyle(op.stops[0][1])
          ctx.fill()
          break
        }
        const g = ctx.createCircularGradient(op.x, op.y, op.r)
        for (let s = 0; s < op.stops.length; s++) g.addColorStop(op.stops[s][0], op.stops[s][1])
        ctx.beginPath()
        ctx.arc(op.x, op.y, op.r, 0, Math.PI * 2)
        ctx.setFillStyle(g)
        ctx.fill()
        break
      }
      case 'shadow':
        // 半透明阴影在小程序上会变成实心黑块，直接跳过
        if (flatten || typeof ctx.setShadow !== 'function') break
        if (op.on) ctx.setShadow(0, op.oy, op.blur, op.c)
        else ctx.setShadow(0, 0, 0, 'rgba(0, 0, 0, 0)')
        break
      case 'text':
        ctx.setTextAlign(op.align || 'left')
        ctx.setTextBaseline('middle')
        ctx.setFillStyle(col(op.color))
        ctx.setFontSize(op.size)
        ctx.fillText(op.text, op.x, op.y)
        // App 端 canvas 不支持字重，用轻微错位描两次模拟加粗
        if ((op.weight || 400) >= 600) {
          ctx.fillText(op.text, op.x + Math.max(0.4, op.size * 0.035), op.y)
        }
        break
    }
  }
}

// 小程序：抖音的 Canvas V2（type="2d"）无法触发 tt.canvasToTempFilePath，
// 这里统一走 Canvas V1（canvas-id + createCanvasContext + draw 回调）导出
function renderToCanvasV1(scene, canvasId, component) {
  return new Promise((resolve, reject) => {
    const api = typeof tt !== 'undefined' ? tt : uni
    let settled = false
    let snapped = false
    let drawTimer = null
    const finish = (fn, value) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      clearTimeout(drawTimer)
      fn(value)
    }
    const timer = setTimeout(() => finish(reject, new Error('导出超时，请重试')), 15000)
    const snap = () => {
      if (snapped || settled) return
      snapped = true
      clearTimeout(drawTimer)
      api.canvasToTempFilePath(
        {
          canvasId,
          x: 0,
          y: 0,
          width: scene.width,
          height: scene.height,
          destWidth: scene.width,
          destHeight: scene.height,
          fileType: 'png',
          success: (res) => finish(resolve, res.tempFilePath),
          fail: (err) => finish(reject, err)
        },
        component
      )
    }
    const ctx = api.createCanvasContext(canvasId, component)
    // 小程序 CanvasContext 不支持圆形渐变与 rgba 半透明，统一转实色绘制
    paintSceneUni(ctx, scene, false, true)
    // 必须在 draw 回调里导出；部分机型回调不触发，用定时器兜底
    ctx.draw(false, () => setTimeout(snap, 80))
    drawTimer = setTimeout(snap, 1500)
  })
}

// 2D 画布（Canvas V2）用属性赋值，补齐场景绘制用的 setXxx 写法
function decorateCanvas2D(ctx) {
  ctx.setFillStyle = (v) => {
    ctx.fillStyle = v
  }
  ctx.setStrokeStyle = (v) => {
    ctx.strokeStyle = v
  }
  ctx.setLineWidth = (v) => {
    ctx.lineWidth = v
  }
  ctx.setFontSize = (v) => {
    ctx.font = Math.round(v) + 'px sans-serif'
  }
  ctx.setTextAlign = (v) => {
    ctx.textAlign = v
  }
  ctx.setTextBaseline = (v) => {
    ctx.textBaseline = v
  }
  ctx.setShadow = (x, y, b, c) => {
    ctx.shadowOffsetX = x
    ctx.shadowOffsetY = y
    ctx.shadowBlur = b
    ctx.shadowColor = c
  }
  return ctx
}

// ---------- 自绘 PNG 编码（toDataURL 不可用时兜底） ----------

const CRC_TABLE = (() => {
  const t = new Uint32Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    t[n] = c >>> 0
  }
  return t
})()

function crc32(bytes) {
  let c = 0xffffffff
  for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 255] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

function adler32(bytes) {
  let a = 1
  let b = 0
  for (let i = 0; i < bytes.length; i++) {
    a = (a + bytes[i]) % 65521
    b = (b + a) % 65521
  }
  return ((b << 16) | a) >>> 0
}

function pngChunk(type, data) {
  const out = new Uint8Array(12 + data.length)
  const dv = new DataView(out.buffer)
  dv.setUint32(0, data.length)
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i)
  out.set(data, 8)
  const body = out.subarray(4, 8 + data.length)
  dv.setUint32(8 + data.length, crc32(body))
  return out
}

// 用 zlib 的 stored 块（不压缩）编码 PNG，体积较大但实现简单、不依赖平台 API
function encodePNG(rgba, width, height) {
  const rowLen = width * 4
  const raw = new Uint8Array((rowLen + 1) * height)
  for (let y = 0; y < height; y++) {
    raw[y * (rowLen + 1)] = 0
    raw.set(rgba.subarray(y * rowLen, (y + 1) * rowLen), y * (rowLen + 1) + 1)
  }
  const blockMax = 65535
  const blocks = Math.max(1, Math.ceil(raw.length / blockMax))
  const z = new Uint8Array(2 + blocks * 5 + raw.length + 4)
  let p = 0
  z[p++] = 0x78
  z[p++] = 0x01
  for (let i = 0; i < blocks; i++) {
    const off = i * blockMax
    const len = Math.min(blockMax, raw.length - off)
    z[p++] = i === blocks - 1 ? 1 : 0
    z[p++] = len & 255
    z[p++] = (len >>> 8) & 255
    const nlen = ~len & 0xffff
    z[p++] = nlen & 255
    z[p++] = (nlen >>> 8) & 255
    z.set(raw.subarray(off, off + len), p)
    p += len
  }
  const ad = adler32(raw)
  z[p++] = (ad >>> 24) & 255
  z[p++] = (ad >>> 16) & 255
  z[p++] = (ad >>> 8) & 255
  z[p++] = ad & 255

  const ihdr = new Uint8Array(13)
  const hdv = new DataView(ihdr.buffer)
  hdv.setUint32(0, width)
  hdv.setUint32(4, height)
  ihdr[8] = 8
  ihdr[9] = 6
  const parts = [
    new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', z),
    pngChunk('IEND', new Uint8Array(0))
  ]
  let total = 0
  for (let i = 0; i < parts.length; i++) total += parts[i].length
  const out = new Uint8Array(total)
  let off = 0
  for (let i = 0; i < parts.length; i++) {
    out.set(parts[i], off)
    off += parts[i].length
  }
  return out
}

function bytesToBase64(bytes) {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'
  const len = bytes.length
  let out = ''
  let i = 0
  for (; i + 2 < len; i += 3) {
    const n = (bytes[i] << 16) | (bytes[i + 1] << 8) | bytes[i + 2]
    out += chars[(n >>> 18) & 63] + chars[(n >>> 12) & 63] + chars[(n >>> 6) & 63] + chars[n & 63]
  }
  const rem = len - i
  if (rem === 1) {
    const n = bytes[i] << 16
    out += chars[(n >>> 18) & 63] + chars[(n >>> 12) & 63] + '=='
  } else if (rem === 2) {
    const n = (bytes[i] << 16) | (bytes[i + 1] << 8)
    out += chars[(n >>> 18) & 63] + chars[(n >>> 12) & 63] + chars[(n >>> 6) & 63] + '='
  }
  return out
}

// 小程序高清导出：Canvas V2 离屏满尺寸绘制 -> 取图片数据 -> 写入本地文件
// 抖音 Canvas V2 不支持 canvasToTempFilePath，优先 toDataURL，不可用时用 getImageData 自行编码 PNG
export function renderToCanvasHD(scene, canvasId) {
  return new Promise((resolve, reject) => {
    const fail = (err) => {
      console.error('[export-hd] ' + (err && (err.errMsg || err.message || err)))
      reject(err instanceof Error ? err : new Error(String(err)))
    }
    const timer = setTimeout(() => fail(new Error('导出超时，请重试')), 20000)
    tt.createSelectorQuery()
      .select('#' + canvasId)
      .fields({ node: true, size: true })
      .exec((res) => {
        const node = res && res[0] && res[0].node
        if (!node) {
          clearTimeout(timer)
          fail(new Error('导出画布未就绪'))
          return
        }
        let ctx = null
        try {
          node.width = Math.floor(scene.width)
          node.height = Math.floor(scene.height)
          ctx = decorateCanvas2D(node.getContext('2d'))
          paintSceneUni(ctx, scene, false)
        } catch (err) {
          clearTimeout(timer)
          fail(err)
          return
        }
        setTimeout(() => {
          const w = Math.floor(scene.width)
          const h = Math.floor(scene.height)
          try {
            let base64 = ''
            let method = 'toDataURL'
            try {
              const url = node.toDataURL('image/png')
              base64 = String(url || '').split(',')[1] || ''
            } catch (err) {
              base64 = ''
            }
            if (!base64) {
              const img = ctx.getImageData(0, 0, w, h)
              base64 = bytesToBase64(encodePNG(img.data, w, h))
              method = 'getImageData'
            }
            const fs = tt.getFileSystemManager()
            const dir = (tt.env && tt.env.USER_DATA_PATH) || 'ttfile://user'
            const filePath = dir + '/pd-export-' + Date.now() + '.png'
            fs.writeFileSync(filePath, base64, 'base64')
            clearTimeout(timer)
            resolve({ path: filePath, method, width: w, height: h })
          } catch (err) {
            clearTimeout(timer)
            fail(err)
          }
        }, 120)
      })
  })
}

export function renderToUniCanvas(scene, canvasId, component) {
  // #ifdef MP
  return renderToCanvasV1(scene, canvasId, component)
  // #endif
  // #ifndef MP
  return new Promise((resolve, reject) => {
    const ctx = uni.createCanvasContext(canvasId, component)
    paintSceneUni(ctx, scene)
    ctx.draw(false, () => {
      uni.canvasToTempFilePath(
        {
          canvasId,
          x: 0,
          y: 0,
          width: scene.width,
          height: scene.height,
          destWidth: scene.width,
          destHeight: scene.height,
          success: (res) => resolve(res.tempFilePath),
          fail: reject
        },
        component
      )
    })
  })
  // #endif
}

export function saveToAlbum(filePath) {
  const api = typeof tt !== 'undefined' ? tt : uni
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('保存相册超时')), 15000)
    const save = () => {
      api.saveImageToPhotosAlbum({
        filePath,
        success: (res) => {
          clearTimeout(timer)
          resolve(res)
        },
        fail: (err) => {
          clearTimeout(timer)
          reject(err)
        }
      })
    }
    // 抖音要求先通过隐私协议授权，否则保存会直接报 privacy permission is not authorized
    // 开发者工具可能不回调该接口，加超时兜底，超时后直接尝试保存
    if (typeof tt !== 'undefined' && typeof api.requirePrivacyAuthorize === 'function') {
      let called = false
      const run = () => {
        if (called) return
        called = true
        save()
      }
      api.requirePrivacyAuthorize({ success: run, fail: run })
      setTimeout(run, 800)
      return
    }
    save()
  })
}

// ---------- 文件名与 H5 下载 ----------

export function exportFileName(kind, title) {
  const safe = String(title || '未命名作品').replace(/[\\/:*?"<>|\s]+/g, '-').slice(0, 40)
  const d = new Date()
  const p = (n) => String(n).padStart(2, '0')
  const stamp = `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}`
  return `${safe}-${kind}-${stamp}.png`
}

export function downloadCanvas(canvas, filename) {
  return new Promise((resolve) => {
    if (typeof document === 'undefined' || !canvas) {
      resolve(false)
      return
    }
    const save = (url) => {
      const a = document.createElement('a')
      a.href = url
      a.download = filename
      a.style.display = 'none'
      document.body.appendChild(a)
      a.click()
      setTimeout(() => {
        a.remove()
        if (url.indexOf('blob:') === 0) URL.revokeObjectURL(url)
      }, 2000)
      resolve(true)
    }
    if (canvas.toBlob) {
      canvas.toBlob((blob) => {
        if (!blob) {
          resolve(false)
          return
        }
        save(URL.createObjectURL(blob))
      }, 'image/png')
    } else {
      save(canvas.toDataURL('image/png'))
    }
  })
}
